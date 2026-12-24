import { colors } from "@elmethis/core/colors";
import { expect, test } from "@playwright/test";

const origin = new URL(process.env.VITE_SITE_URL || "https://www.ikuma.cloud").origin;

test.describe("static site without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("both languages have standalone content, metadata, and navigation", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Ikuma Yamashita");
    await expect(page.getByRole("button")).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${origin}/`);
    await expect(page.locator('link[hreflang="ja"]')).toHaveAttribute("href", `${origin}/ja/`);
    await expect(page.getByRole("link", { name: "Read the blog" })).toHaveAttribute(
      "href",
      `${origin}/blog`,
    );
    await expect(page.getByRole("link", { name: "Get in touch" })).toHaveAttribute(
      "href",
      "mailto:me@ikuma.cloud",
    );
    await page.getByRole("link", { name: "日本語" }).click();
    await expect(page).toHaveURL("/ja/");
    await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("Ikuma Yamashita");
    await expect(page).toHaveTitle("Ikuma Yamashita · ikuma.cloud");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${origin}/ja/`);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      "content",
      `${origin}/ja/`,
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      `${origin}/preview.png`,
    );
    await expect(page.getByRole("link", { name: "ブログを読む" })).toHaveAttribute(
      "href",
      `${origin}/ja/blog`,
    );
    await expect(page.getByRole("link", { name: "プライバシーポリシー" })).toHaveAttribute(
      "href",
      `${origin}/ja/privacy`,
    );
    await page.getByRole("link", { name: "English" }).click();
    await expect(page).toHaveURL("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });

  test("directory indexes and missing URLs work without an SPA fallback", async ({ page }) => {
    await page.goto("/ja?test=1");
    await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    const response = await page.goto("/missing-page");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading")).toHaveText("404 · Page not found");
    await page.getByRole("link", { name: "Back to the home page" }).click();
    await expect(page).toHaveURL("/");
  });
});

test("Elmethis theme overrides the OS preference across languages", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const root = page.locator("html");
  // Compare with the published palette in the browser's own CSS serialization.
  const [light, dark] = await page.evaluate(
    (values) =>
      values.map((value) => {
        const { style } = document.createElement("span");
        style.color = value;
        return style.color;
      }),
    [colors.semantic.light["surface-base"], colors.semantic.dark["surface-base"]],
  );
  await expect(root).toHaveCSS("background-color", light);
  await page.getByRole("button", { name: "Toggle color theme" }).press("Enter");
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(root).toHaveCSS("background-color", dark);
  // The new document should already be dark before Solid hydrates it.
  await page.route("**/*.js", (route) => route.abort(), { times: 1 });
  await page.getByRole("link", { name: "日本語" }).click();
  await expect(root).toHaveAttribute("lang", "ja");
  await expect(root).toHaveCSS("background-color", dark);
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "テーマを切り替える" }).click();
  await expect(root).toHaveCSS("background-color", light);
});

test("language navigation in dev has Elmethis styles before hydration", async ({ page }) => {
  const { createServer } = await import("vite");
  const server = await createServer({ server: { host: "127.0.0.1", port: 0 }, logLevel: "error" });
  try {
    await server.listen();
    await page.goto(server.resolvedUrls!.local[0]);
    const toggleHeight = () =>
      page.getByRole("button").evaluate((el) => el.getBoundingClientRect().height);
    const hydratedHeight = await toggleHeight();

    // Hold the next document at its server-rendered state, before Vite can inject CSS.
    await page.route("**/*", (route) =>
      route.request().resourceType() === "script" ? route.abort() : route.continue(),
    );
    await page.getByRole("link", { name: "日本語" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    expect(await toggleHeight()).toBe(hydratedHeight);
  } finally {
    await server.close();
  }
});

test("all resources are local and the page fits narrow screens", async ({ page, baseURL }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(response.url());
  });
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    errors.push(url.href);
    return route.abort();
  });
  await page.setViewportSize({ width: 320, height: 720 });
  for (const path of ["/", "/ja/"]) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByRole("heading", { level: 1 }).locator("img")).toBeInViewport();
    await expect(page.getByRole("link", { name: "Speaker Deck" })).toBeVisible();
    await expect(page.getByRole("link", { name: "GitHub" })).toBeVisible();
    await page.evaluate(() => Promise.all(Array.from(document.images, (image) => image.decode())));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
  }
  expect(errors).toEqual([]);
});
