import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assert, expect, onTestFinished, test, vi } from "vitest";
import { readBlog } from "./blog.ts";

const source = `---
title: Example
description: A test article
publishedAt: 2026-06-01
---
Read [the docs][docs].

![A diagram](./image/common/diagram.svg)

[docs]: https://example.org/
`;

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "blog-"));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const dir = join(root, "blog", "example");
  mkdirSync(join(dir, "image", "common"), { recursive: true });
  writeFileSync(join(root, "tags.yaml"), "art: { name: { en: Art, ja: アート } }");
  const write = (file: string, text: string) => writeFileSync(join(dir, file), text);
  write("image/common/diagram.svg", "<svg/>");
  write("article.yaml", "tags: [art]");
  write("en.md", source);
  return { root, write, read: () => readBlog(root) };
}

test("publication requires both translations; drafts emit no routes or assets", () => {
  const { write, read } = fixture();
  expect(read).toThrow(/ja\.md/);
  write("article.yaml", "draft: true\ntags: [art]");
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const { pages, assets, search } = read();
  expect(warn).toHaveBeenCalledWith("Unused blog tags: art");
  expect(Object.keys(pages)).toEqual(["/blog/", "/ja/blog/"]);
  expect(search).toStrictEqual({ en: {}, ja: {} });
  expect(assets.size).toBe(0);
  expect(pages["/blog/"]).toStrictEqual({ kind: "index", posts: [], tags: [] });
});

test("translations share one asset, keep reference links and localize tags", () => {
  const { write, read } = fixture();
  write("ja.md", source.replace("A diagram", "図"));
  const { pages, assets } = read();
  expect(assets.size).toBe(1);
  const page = pages["/ja/blog/article/example/"];
  assert(page.kind === "article");
  expect(page.post.tags).toStrictEqual([{ id: "art", name: "アート", icon: undefined }]);
  expect(page.definitions).toBe("[docs]: https://example.org/");
  expect(page.blocks[1]).toStrictEqual({
    src: "/content/blog/example/image/common/diagram.svg",
    alt: "図",
  });
});

test("search includes visible Markdown, code, alt text and captions, but not link targets or comments", () => {
  const { write, read } = fixture();
  write(
    "ja.md",
    source.replace("Read", "読**む**").replace("diagram.svg)", 'diagram.svg "Caption")') +
      "\n<!-- hidden -->\n\n```ts\nexample()\n```\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n",
  );
  const { search } = read();
  expect(search.en.example).toBe("Read the docs. A diagram");
  expect(search.ja.example).toBe("読む the docs. A diagram Caption example() A B 1 2");
});

test("article blocks share one set of link definitions without leaking image references", () => {
  const { write, read } = fixture();
  write(
    "ja.md",
    source.replace("(./image/common/diagram.svg)", "[figure]") +
      '[figure]: ./image/common/diagram.svg "Diagram"\n\nMore [docs][docs].\n\n```md\n![example](./image/invalid.svg)\n```\n',
  );
  const page = read().pages["/ja/blog/article/example/"];
  assert(page.kind === "article");
  expect(page.definitions).toBe("[docs]: https://example.org/");
  expect(page.blocks).toStrictEqual([
    "Read [the docs][docs].",
    { src: "/content/blog/example/image/common/diagram.svg", alt: "A diagram", title: "Diagram" },
    "More [docs][docs].\n\n```md\n![example](./image/invalid.svg)\n```",
  ]);
});

test("invalid dates, missing metadata and invalid image references fail the build", () => {
  const { write, read } = fixture();
  for (const [before, after, error] of [
    ["2026-06-01", "2026-02-29", /publishedAt/],
    ["2026-06-01", "2026-06-01\nupdatedAt: 2026-05-01", /predates/],
    ["title: Example", "", /title/],
    ["diagram.svg", "missing.svg", /missing\.svg/],
    ["./image/common/", "./image/en/", /expected .*image\/ja/],
    ["./image/common/", "https://example.org/", /expected .*image\/common/],
  ] as const) {
    write("ja.md", source.replace(before, after));
    expect(read).toThrow(error);
  }
});

test("a local tag SVG is shared across languages and published only when used", () => {
  const { root, write, read } = fixture();
  mkdirSync(join(root, "icons"));
  const icon = join(root, "icons", "brush.svg");
  writeFileSync(icon, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"/>');
  writeFileSync(
    join(root, "tags.yaml"),
    "art: { name: { en: Art, ja: アート }, icon: ./icons/brush.svg }",
  );
  write("ja.md", source);
  const { pages, assets } = read();
  const url = "/content/icons/brush.svg";
  expect(assets.get(url)).toBe(icon);
  for (const [path, name] of [
    ["/blog/", "Art"],
    ["/ja/blog/", "アート"],
  ]) {
    const page = pages[path];
    assert(page.kind === "index");
    expect(page.posts[0].tags).toStrictEqual([{ id: "art", name, icon: url }]);
    expect(page.tags).toStrictEqual(page.posts[0].tags);
  }
  write("article.yaml", "draft: true\ntags: [art]");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  expect(read().assets.size).toBe(0);
});

test("tag icons must be existing SVG files under content/icons", () => {
  const { root, write, read } = fixture();
  write("ja.md", source);
  for (const icon of [
    "./icons/missing.svg",
    "./icons/../other.svg",
    "./icons/photo.png",
    "https://example.org/art.svg",
    "mdiPalette",
  ]) {
    writeFileSync(join(root, "tags.yaml"), `art: { name: { en: Art, ja: アート }, icon: ${icon} }`);
    expect(read, icon).toThrow(/tags\.yaml/);
  }
});

test("tag IDs must be unique and listed in tags.yaml", () => {
  const { write, read } = fixture();
  write("ja.md", source);
  write("article.yaml", "tags: [art, art]");
  expect(read).toThrow(/Duplicate tag/);
  write("article.yaml", "tags: [typo]");
  expect(read).toThrow(/unknown tag typo/);
});
