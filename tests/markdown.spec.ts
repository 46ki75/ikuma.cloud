import { expect, test } from "@playwright/test";
import { load } from "js-yaml";
import { marked } from "marked";
import { origin } from "./site";

test.use({ javaScriptEnabled: false });

const alternate = 'link[rel="alternate"][type="text/markdown"]';
const describedBy = 'link[rel="describedby"]';

test("llms.txt and HTML discover every published Markdown page in both languages", async ({
  page,
  request,
}) => {
  const response = await request.get("/llms.txt");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toMatch(/^text\/plain;\s*charset=utf-8$/i);
  const directory = await response.text();
  expect(directory).toMatch(/^# Ikuma Yamashita\n\n> /);
  for (const [root, language, locale] of [
    ["/", "English", "en"],
    ["/ja/", "日本語", "ja"],
  ]) {
    expect(directory).toContain(`## ${language}\n`);
    const section = directory.split(`## ${language}\n`)[1].split("\n## ")[0];
    await page.goto(`${root}blog/`);
    const articles = await page
      .locator("main li h2 a")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")!));
    const paths = [root, `${root}blog/`, `${root}blog/search/`, ...articles];
    expect(Array.from(section.matchAll(/\]\(([^)]+)\)/g), (match) => match[1])).toEqual(
      paths.map((path) => `${origin}${path}index.md`),
    );
    for (const path of paths) {
      const markdown = `${path}index.md`;
      await page.goto(path);
      await expect(page.locator(alternate)).toHaveAttribute("href", markdown);
      await expect(page.locator(describedBy)).toHaveAttribute("href", "/llms.txt");
      const file = await request.get(markdown, { headers: { Accept: "text/html" } });
      expect(file.status(), markdown).toBe(200);
      expect(file.headers()["content-type"]).toMatch(/^text\/markdown;\s*charset=utf-8$/i);
      const text = await file.text();
      const [, front, title, body] = /^---\n([\s\S]*?)\n---\n\n# (.+)\n\n([\s\S]*)$/.exec(text)!;
      const metadata = load(front);
      expect(metadata).toMatchObject({
        title,
        author: "Ikuma Yamashita",
        language: locale,
        canonical: origin + path,
      });
      await expect(page.locator("h1")).toHaveAccessibleName(title);
      if (path === root) {
        expect(body).toContain(await page.locator("main p").innerText());
        expect(body).toContain(`${origin}${root}blog/index.md`);
      } else if (path === `${root}blog/search/`) {
        expect(body).toContain(`## ${locale === "en" ? "Illustration" : "イラスト"}\n`);
        expect(body).toContain(`](${origin}${root}blog/article/leather-shoes-painting/index.md)`);
      } else if (path === `${root}blog/`) {
        for (const article of articles) expect(body).toContain(`](${origin}${article}index.md)`);
      } else {
        expect(metadata).toMatchObject({
          publishedAt: await page.locator("article time").first().getAttribute("datetime"),
          description: await page.locator('meta[name="description"]').getAttribute("content"),
          tags: expect.any(Array),
        });
        if (path.endsWith("/leather-shoes-painting/")) {
          expect(metadata).toMatchObject({ tags: [locale === "ja" ? "イラスト" : "Illustration"] });
        }
        const images: string[][] = [];
        marked.walkTokens(marked.lexer(body), (token) => {
          if (token.type === "image") images.push([token.text, token.href]);
        });
        const htmlImages = await page
          .locator("article figure img")
          .evaluateAll(
            (nodes, base) =>
              nodes.map((img) => [img.getAttribute("alt"), base + img.getAttribute("src")]),
            origin,
          );
        expect(images).toEqual(htmlImages);
        expect(front).not.toMatch(/\.\/image\/|\/content\/icons\/|^draft:|^featured:/m);
      }
    }
  }
});

test("paths select the format and missing documents stay missing", async ({ request, page }) => {
  const path = "/blog/article/production-rag-flow/";
  const html = await request.get(path, { headers: { Accept: "text/markdown" } });
  expect(html.status()).toBe(200);
  expect(html.headers()["content-type"]).toContain("text/html");
  const file = await request.get(`${path}index.md`);
  expect(file.status()).toBe(200);
  const text = await file.text();
  expect(text).toContain("```python\ndef reciprocal_rank_fusion");
  expect(text).toContain("| Stage");
  expect(text).not.toContain("<script");
  for (const missing of [
    "/404/index.md",
    "/blog/article/missing/index.md",
    "/blog/article/production-rag-flow.md",
    "/content/blog/production-rag-flow/en.md",
  ]) {
    expect((await request.get(missing)).status(), missing).toBe(404);
  }
  await page.goto("/not-found/");
  await expect(page.locator(`${alternate}, ${describedBy}`)).toHaveCount(0);
});
