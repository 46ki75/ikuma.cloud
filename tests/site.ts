import { expect, type Page } from "@playwright/test";

export const origin = new URL(process.env.VITE_SITE_URL || "https://www.ikuma.cloud").origin;

export async function monitorLocalAssets(page: Page, baseURL: string | undefined) {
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
  return errors;
}

export async function checkNarrowPage(page: Page, path: string) {
  await page.setViewportSize({ width: 320, height: 720 });
  const response = await page.goto(path);
  expect(response?.status(), path).toBe(200);
  await expect(page.locator("main h1")).toHaveCount(1);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images, (image) => image.decode()));
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(
    320,
  );
}
