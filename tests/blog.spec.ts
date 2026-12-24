import { expect, test } from "@playwright/test";
import { checkNarrowPage, monitorLocalAssets, origin } from "./site";

test.describe("prerendered blog", () => {
  test.use({ javaScriptEnabled: false });

  test("the blog index links to articles and switching languages keeps the slug", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Read the blog" }).click();
    await expect(page).toHaveURL("/blog/");
    await page.getByRole("link", { name: /Production RAG in six stages/ }).click();
    await expect(page).toHaveURL("/blog/article/production-rag-flow/");
    await expect(page.locator("article table tbody tr")).toHaveCount(6);
    await expect(page.locator("article pre.shiki").first()).toContainText("reciprocal_rank_fusion");
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", "article");
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      `${origin}/content/blog/production-rag-flow/image/en/cover.webp`,
    );
    const ja = "/ja/blog/article/production-rag-flow/";
    await expect(page.locator('head link[hreflang="ja"]')).toHaveAttribute("href", origin + ja);
    await page.getByRole("link", { name: "日本語" }).click();
    await expect(page).toHaveURL(ja);
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute("href", origin + ja);
    await expect(page.locator("h1")).toHaveText("本番運用のRAGを6つのステージで考える");
    const diagrams = page.locator("article figure img");
    await expect(diagrams).toHaveCount(9);
    await expect(diagrams.first()).toHaveAttribute("src", /\/image\/ja\//);
    await page.getByRole("link", { name: "English" }).click();
    await expect(diagrams.first()).toHaveAttribute("src", /\/image\/en\//);
  });

  test("tag icons accompany localized names on the index and article", async ({ page }) => {
    await page.goto("/blog/");
    const article = page.locator('a[href="/blog/article/leather-shoes-painting/"]');
    const card = page.locator("main li").filter({ has: article });
    const icon = card.locator('img[src^="/content/icons/"]');
    await expect(icon).toBeVisible();
    await expect(icon).toHaveAttribute("alt", "");
    await expect(card.getByText("Illustration", { exact: true })).toBeVisible();
    const src = await icon.getAttribute("src");
    await article.click();
    const articleIcon = page.locator('article img[src^="/content/icons/"]');
    await expect(articleIcon).toHaveAttribute("src", src!);
    await page.getByRole("link", { name: "日本語" }).click();
    await expect(articleIcon).toHaveAttribute("src", src!);
    await expect(page.getByText("イラスト", { exact: true })).toBeVisible();
  });

  test("shared screenshots keep localized captions and alternative text", async ({ page }) => {
    const path = "blog/article/amazon-bedrock-open-webui/";
    await page.goto(`/${path}`);
    const figure = page.locator("article figure:has(img)").first();
    const image = figure.locator("img");
    const url = await image.getAttribute("src");
    await expect(image).toHaveAttribute("alt", /Amazon Nova Pro selected/);
    await expect(figure.locator("figcaption")).toContainText("A GUI-based chat application");
    await page.goto(`/ja/${path}`);
    await expect(image).toHaveAttribute("src", url!);
    await expect(image).toHaveAttribute("alt", /Amazon Nova Pro を選択/);
    await expect(figure.locator("figcaption")).toContainText("アプリケーション開発なしで");
  });

  test("shared illustrations use the same URL with localized alt text", async ({ page }) => {
    for (const [slug, count] of [
      ["leather-shoes-painting", 15],
      ["llm-tool-call", 2],
    ] as const) {
      await page.goto(`/blog/article/${slug}`);
      const images = page.locator("article figure img");
      await expect(images).toHaveCount(count);
      const original = await images.evaluateAll((nodes) => nodes.map((n) => n.getAttribute("src")));
      expect(original.every((src) => src?.includes("/image/common/"))).toBe(true);
      const alt = await images.first().getAttribute("alt");
      await page.getByRole("link", { name: "日本語" }).click();
      await expect(images).toHaveCount(count);
      expect(await images.evaluateAll((nodes) => nodes.map((n) => n.getAttribute("src")))).toEqual(
        original,
      );
      expect(await images.first().getAttribute("alt")).not.toBe(alt);
    }
    expect((await page.goto("/blog/article/not-an-article/"))?.status()).toBe(404);
  });
});

test("article assets load locally on narrow screens and the theme remains interactive", async ({
  page,
  baseURL,
}) => {
  const errors = await monitorLocalAssets(page, baseURL);
  for (const root of ["/blog/", "/ja/blog/"]) {
    await checkNarrowPage(page, root);
    const links = await page
      .locator("main li h2 a")
      .evaluateAll((anchors) => anchors.map((a) => a.getAttribute("href")!));
    expect(links).toEqual(
      expect.arrayContaining([
        `${root}article/production-rag-flow/`,
        `${root}article/llm-tool-call/`,
        `${root}article/leather-shoes-painting/`,
        `${root}article/amazon-bedrock-open-webui/`,
        `${root}article/receive-email-amazon-ses-store-in-s3/`,
        `${root}article/github-actions-oidc-assume-aws-iam-roles/`,
        `${root}article/deploy-regular-app-to-aws-lambda/`,
        `${root}article/nitro-nodejs-aws-lambda-runtime/`,
        `${root}article/create-graphql-api-aws-lambda-rust/`,
      ]),
    );
    for (const path of links) {
      expect(path.startsWith(`${root}article/`)).toBe(true);
      await checkNarrowPage(page, path);
      if (path.includes("production-rag-flow")) {
        await expect(page.locator("article pre.shiki")).toHaveCount(3);
        await expect(page.locator("article table")).toHaveCSS("border-collapse", "collapse");
      }
    }
  }
  await page.getByRole("button", { name: "テーマを切り替える" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(errors).toEqual([]);
});
