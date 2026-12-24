import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { searchPosts } from "../src/search-posts.ts";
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

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "blog-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = join(root, "blog", "example");
  mkdirSync(join(dir, "image", "common"), { recursive: true });
  writeFileSync(join(root, "tags.yaml"), "art: { name: { en: Art, ja: アート } }");
  const write = (file: string, text: string) => writeFileSync(join(dir, file), text);
  write("image/common/diagram.svg", "<svg/>");
  write("article.yaml", "tags: [art]");
  write("en.md", source);
  return { root, write, read: () => readBlog(root) };
}

test("publication requires both translations; drafts emit no routes or assets", (t) => {
  const { write, read } = fixture(t);
  assert.throws(read, /ja\.md/);
  write("article.yaml", "draft: true\ntags: [art]");
  const warn = t.mock.method(console, "warn", () => {});
  const { pages, assets, search } = read();
  assert.match(warn.mock.calls[0].arguments[0], /Unused blog tags: art/);
  assert.deepEqual(Object.keys(pages), [
    "/blog/",
    "/blog/search/",
    "/ja/blog/",
    "/ja/blog/search/",
  ]);
  assert.deepEqual(search, { en: {}, ja: {} });
  assert.deepEqual(pages["/blog/search/"], { kind: "search", posts: [], tags: [] });
  assert.equal(assets.size, 0);
  assert.deepEqual(pages["/blog/"], { kind: "index", posts: [] });
});

test("translations share one asset, keep reference links and localize tags", (t) => {
  const { write, read } = fixture(t);
  write("ja.md", source.replace("A diagram", "図"));
  const { pages, assets } = read();
  assert.equal(assets.size, 1);
  const page = pages["/ja/blog/article/example/"];
  assert.equal(page.kind, "article");
  assert.deepEqual(page.post.tags, [{ id: "art", name: "アート", icon: undefined }]);
  assert.equal(page.definitions, "[docs]: https://example.org/");
  assert.deepEqual(page.blocks[1], {
    src: "/content/blog/example/image/common/diagram.svg",
    alt: "図",
  });
});

test("search includes visible Markdown, code, alt text and captions, but not link targets or comments", (t) => {
  const { write, read } = fixture(t);
  write(
    "ja.md",
    source.replace("Read", "読**む**").replace("diagram.svg)", 'diagram.svg "Caption")') +
      "\n<!-- hidden -->\n\n```ts\nexample()\n```\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n",
  );
  const { search } = read();
  assert.equal(search.en.example, "Read the docs. A diagram");
  assert.equal(search.ja.example, "読む the docs. A diagram Caption example() A B 1 2");
});

test("keywords must all match and rank by title, tag, description, then article body", (t) => {
  const { write, read } = fixture(t);
  write("ja.md", source);
  const page = read().pages["/blog/"];
  assert.equal(page.kind, "index");
  const base = { ...page.posts[0], description: "A test post" };
  const posts = [
    { ...base, slug: "body" },
    { ...base, slug: "summary", description: "sketch" },
    { ...base, slug: "tag", tags: [{ id: "sketch", name: "Sketch" }] },
    { ...base, slug: "title", title: "Sketch" },
  ];
  const bodies = { body: "Sketch" };
  const find = (query: string) => searchPosts(posts, bodies, query, []).map((p) => p.slug);
  assert.deepEqual(find("ＳＫＥＴＣＨ"), ["title", "tag", "summary", "body"]);
  assert.deepEqual(find("art　sketch"), ["title", "summary", "body"]);
  assert.deepEqual(find("example"), ["body", "summary", "tag"]);
  assert.deepEqual(find("   "), ["body", "summary", "tag", "title"]);
});

test("article blocks share one set of link definitions without leaking image references", (t) => {
  const { write, read } = fixture(t);
  write(
    "ja.md",
    source.replace("(./image/common/diagram.svg)", "[figure]") +
      '[figure]: ./image/common/diagram.svg "Diagram"\n\nMore [docs][docs].\n\n```md\n![example](./image/invalid.svg)\n```\n',
  );
  const page = read().pages["/ja/blog/article/example/"];
  assert.equal(page.kind, "article");
  assert.equal(page.definitions, "[docs]: https://example.org/");
  assert.deepEqual(page.blocks, [
    "Read [the docs][docs].",
    { src: "/content/blog/example/image/common/diagram.svg", alt: "A diagram", title: "Diagram" },
    "More [docs][docs].\n\n```md\n![example](./image/invalid.svg)\n```",
  ]);
});

test("invalid dates, missing metadata and invalid image references fail the build", (t) => {
  const { write, read } = fixture(t);
  for (const [before, after, error] of [
    ["2026-06-01", "2026-02-29", /publishedAt/],
    ["2026-06-01", "2026-06-01\nupdatedAt: 2026-05-01", /predates/],
    ["title: Example", "", /title/],
    ["diagram.svg", "missing.svg", /missing\.svg/],
    ["./image/common/", "./image/en/", /expected .*image\/ja/],
    ["./image/common/", "https://example.org/", /expected .*image\/common/],
  ] as const) {
    write("ja.md", source.replace(before, after));
    assert.throws(read, error);
  }
});

test("a local tag SVG is shared across languages and published only when used", (t) => {
  const { root, write, read } = fixture(t);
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
  assert.equal(assets.get(url), icon);
  for (const [path, name] of [
    ["/blog/", "Art"],
    ["/ja/blog/", "アート"],
  ]) {
    const page = pages[path];
    assert.equal(page.kind, "index");
    assert.deepEqual(page.posts[0].tags, [{ id: "art", name, icon: url }]);
  }
  write("article.yaml", "draft: true\ntags: [art]");
  t.mock.method(console, "warn", () => {});
  assert.equal(read().assets.size, 0);
});

test("tag icons must be existing SVG files under content/icons", (t) => {
  const { root, write, read } = fixture(t);
  write("ja.md", source);
  for (const icon of [
    "./icons/missing.svg",
    "./icons/../other.svg",
    "./icons/photo.png",
    "https://example.org/art.svg",
    "mdiPalette",
  ]) {
    writeFileSync(join(root, "tags.yaml"), `art: { name: { en: Art, ja: アート }, icon: ${icon} }`);
    assert.throws(read, /tags\.yaml/, icon);
  }
});

test("tag IDs must be unique and listed in tags.yaml", (t) => {
  const { write, read } = fixture(t);
  write("ja.md", source);
  write("article.yaml", "tags: [art, art]");
  assert.throws(read, /Duplicate tag/);
  write("article.yaml", "tags: [typo]");
  assert.throws(read, /unknown tag typo/);
});
