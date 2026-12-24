import { expect, test } from "@playwright/test";
import { checkNarrowPage, monitorLocalAssets, origin } from "./site";

const search = "/blog/";
const index = `${search}search.json`;
const titles = "main li h2 a";

test("the blog loads full text once on the first keyword and ranks titles above body matches", async ({
  page,
  baseURL,
}) => {
  const errors = await monitorLocalAssets(page, baseURL);
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith(index)) requests.push(request.url());
  });
  await page.goto("/blog/article/production-rag-flow/");
  await expect(page.getByRole("link", { name: "Search articles" })).toHaveCount(0);
  await page.getByRole("link", { name: "All posts" }).click();
  await expect(page).toHaveURL(search);
  await expect(page.locator("h1")).toHaveAccessibleName("Blog");
  const count = await page.locator(titles).count();
  await expect(page.getByRole("status")).toHaveText(`${count} articles`);
  const field = page.getByRole("searchbox", { name: "Search articles" });
  await field.focus();
  await field.fill("  ");
  await field.press("Enter");
  await field.clear();
  expect(requests).toEqual([]);
  await field.fill("Ｒｕｓｔ");
  await expect(page.locator(titles).first()).toContainText("GraphQL API on AWS Lambda with Rust");
  await expect(page.locator(titles).filter({ hasText: "Nitro" })).toHaveCount(1);
  await field.fill("RAG reciprocal_rank_fusion");
  await expect(page.locator(titles)).toHaveCount(1);
  await expect(page.locator(titles)).toHaveText("Production RAG in six stages");
  await expect(page).toHaveURL(`${search}?q=RAG+reciprocal_rank_fusion`);
  await field.fill("no-such-word-here");
  await expect(page.locator(titles)).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("No articles found");
  await page.getByRole("button", { name: "Clear all" }).click();
  await expect(page).toHaveURL(search);
  await expect(page.locator(titles)).toHaveCount(count);
  expect(requests).toEqual([baseURL + index]);
  expect(errors).toEqual([]);
});

test("tag links, multi-tag intersections, and shared searches work in both languages", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith(index)) requests.push(new URL(request.url()).pathname);
  });
  await page.goto(search);
  const tag = page.getByRole("link", { name: "AWS", exact: true }).first();
  await expect(tag).toHaveAttribute("href", `${search}?tag=aws`);
  await tag.click();
  const aws = page.getByRole("button", { name: "AWS", exact: true });
  const ai = page.getByRole("button", { name: "AI", exact: true });
  await expect(aws).toHaveAttribute("aria-pressed", "true");
  await ai.press("Space");
  await expect(page.locator(titles)).toHaveCount(1);
  await expect(page.locator(titles)).toContainText("Bedrock");
  await page.goBack();
  await expect(ai).toHaveAttribute("aria-pressed", "false");
  await expect(aws).toHaveAttribute("aria-pressed", "true");
  await page.goForward();
  await expect(ai).toHaveAttribute("aria-pressed", "true");
  expect(requests).toEqual([]);
  await page.getByRole("searchbox").fill("LiteLLM");
  const params = "?q=LiteLLM&tag=aws&tag=ai";
  await expect(page).toHaveURL(search + params);
  await page.reload();
  await expect(page.getByRole("searchbox")).toHaveValue("LiteLLM");
  await expect(ai).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "日本語" }).click();
  await expect(page).toHaveURL(`/ja${search}${params}`);
  await expect(page.locator(titles)).toHaveCount(1);
  await expect(page.locator(titles)).toContainText("のモデルを使用する方法");
  await expect(aws).toHaveAttribute("aria-pressed", "true");
  await expect(ai).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("status")).toHaveText("検索結果: 1");
  expect(new Set(requests)).toEqual(new Set([index, `/ja${index}`]));
  await page.locator(titles).click();
  await page.locator("article").getByRole("link", { name: "LLM", exact: true }).click();
  await expect(page).toHaveURL(`/ja${search}?tag=llm`);
  await expect(page.getByRole("button", { name: "LLM", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("Japanese searches normalize half-width kana and ignore stale or duplicate tags", async ({
  page,
}) => {
  await checkNarrowPage(page, `/ja${search}?tag=illustration&tag=missing&tag=illustration`);
  const illustration = page.getByRole("button", { name: "イラスト" });
  await expect(illustration).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(titles)).toHaveCount(1);
  await illustration.click();
  await expect(page).toHaveURL(`/ja${search}`);
  await page.getByRole("searchbox").fill("ﾊｲﾗｲﾄ");
  await expect(page.locator(titles)).toHaveCount(1);
  await expect(page.locator(titles)).toContainText("革素材の靴");
});

test("typing waits for a pause, but Enter, clearing, tags, and history apply immediately", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.goto(`${search}?q=nitro`);
  const field = page.getByRole("searchbox");
  const status = page.getByRole("status");
  await expect(status).toHaveText("Results: 1");
  await page.clock.pauseAt(new Date("2026-01-01T00:01:00Z"));

  await field.fill("no-such");
  await page.clock.runFor(100);
  await field.fill("no-such-word");
  await page.clock.runFor(149);
  await expect(field).toHaveValue("no-such-word");
  await expect(page).toHaveURL(`${search}?q=nitro`);
  await expect(status).toHaveText("Results: 1");
  await page.clock.runFor(1);
  await expect(status).toContainText("No articles found");
  await expect(page).toHaveURL(`${search}?q=no-such-word`);

  await field.fill("nitro");
  await field.press("Enter");
  await expect(status).toHaveText("Results: 1");
  await field.clear();
  await expect(page).toHaveURL(search);
  await field.fill("lambda");
  await page.getByRole("button", { name: "Rust", exact: true }).press("Space");
  await expect(page).toHaveURL(`${search}?q=lambda&tag=rust`);
  await expect(status).toHaveText("Results: 1");
  await field.fill("discard this");
  await page.getByRole("button", { name: "Clear all" }).press("Enter");
  await expect(field).toHaveValue("");
  await page.clock.runFor(150);
  await expect(page).toHaveURL(search);
  await field.fill("discard this too");
  await page.goBack();
  await expect(field).toHaveValue("lambda");
  await page.clock.runFor(150);
  await expect(page).toHaveURL(`${search}?q=lambda&tag=rust`);
});

test("Japanese IME composition never searches the uncommitted text", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.goto(`/ja${search}`);
  const field = page.getByRole("searchbox");
  await page.clock.pauseAt(new Date("2026-01-01T00:01:00Z"));
  await field.focus();
  const session = await page.context().newCDPSession(page);
  await session.send("Input.imeSetComposition", {
    text: "くつ",
    selectionStart: 2,
    selectionEnd: 2,
  });
  await field.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await page.clock.runFor(300);
  await expect(field).toHaveValue("くつ");
  await expect(page).toHaveURL(`/ja${search}`);
  await page.keyboard.insertText("靴");
  await page.clock.runFor(150);
  await expect(page).toHaveURL(`/ja${search}?q=${encodeURIComponent("靴")}`);
  await expect(page.getByRole("status")).toHaveText("検索結果: 1");
});

test("only interactive result changes animate, and reduced motion opts out", async ({ page }) => {
  const list = page.locator("main ul");
  const clear = page.getByRole("button", { name: "Clear all" });
  await page.setViewportSize({ width: 1280, height: 1000 });
  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    await page.emulateMedia({ reducedMotion });
    await page.goto(`${search}?q=reciprocal_rank_fusion`);
    await expect(page.getByRole("status")).toHaveText("Results: 1");
    // AutoAnimate positions its parent when the lazy module attaches.
    if (reducedMotion === "no-preference") await expect(list).toHaveCSS("position", "relative");
    await expect(page.locator(titles)).toHaveCount(1);
    expect(await list.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
    const animated = await clear.evaluate(async (button: HTMLButtonElement) => {
      button.click();
      await new Promise(requestAnimationFrame);
      return Array.from(document.querySelectorAll("main li")).some(
        (el) => el.getAnimations().length > 0,
      );
    });
    expect(animated).toBe(reducedMotion === "no-preference");
    await expect(page.locator(titles)).toHaveCount(9);
  }
});

test("blog indexes stay crawlable without JavaScript and contain only localized content", async ({
  browser,
  request,
}) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  for (const prefix of ["", "/ja"]) {
    const path = prefix + search;
    const response = await page.goto(path + "?q=example");
    expect(response?.status()).toBe(200);
    expect(await response!.text()).not.toContain("reciprocal_rank_fusion");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", origin + path);
    await expect(page.locator('link[hreflang="ja"]')).toHaveAttribute(
      "href",
      `${origin}/ja${search}`,
    );
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
    await expect(page.locator("h1")).toHaveAccessibleName(prefix ? "ブログ" : "Blog");
    await expect(page.locator(titles)).toHaveCount(9);
    await expect(page.getByRole("searchbox")).not.toBeVisible();
    await expect(page.getByText(/JavaScript/)).toBeVisible();
    const json = await request.get(prefix + index);
    expect(json.status()).toBe(200);
    expect(json.headers()["content-type"]).toContain("application/json");
    const bodies = await json.json();
    const paths = await page
      .locator(titles)
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("href")));
    expect(
      Object.keys(bodies)
        .map((slug) => `${prefix}/blog/article/${slug}/`)
        .sort(),
    ).toEqual(paths.sort());
    expect(bodies["production-rag-flow"]).toContain("reciprocal_rank_fusion");
    expect(bodies["leather-shoes-painting"]).toContain(prefix ? "メリージェーン" : "Mary Janes");
  }
  await page.close();
});

test("legacy search URLs redirect to the matching blog without losing filters", async ({
  request,
}) => {
  const query = "?q=lambda&tag=aws&tag=rust";
  for (const root of [search, `/ja${search}`]) {
    for (const [from, to] of [
      ["search", ""],
      ["search/", ""],
      ["search/index.html", ""],
      ["search/index.md", "index.md"],
      ["search/index.json", "search.json"],
    ]) {
      const response = await request.get(root + from + query, { maxRedirects: 0 });
      expect(response.status()).toBe(301);
      expect(response.headers().location).toBe(root + to + query);
    }
  }
});

test("a failed index request still allows metadata and tag searches", async ({ page }) => {
  await page.route(`**${index}`, (route) => route.fulfill({ status: 503 }));
  await page.goto(`${search}?q=nitro`);
  await expect(page.getByRole("status")).toContainText("Full text is unavailable");
  await expect(page.locator(titles)).toHaveCount(1);
  await expect(page.locator(titles)).toContainText("Nitro");
  await page.getByRole("button", { name: "Rust", exact: true }).click();
  await expect(page.locator(titles)).toHaveCount(0);
});
