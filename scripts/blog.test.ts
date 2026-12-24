import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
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
  const { pages, assets } = read();
  assert.match(warn.mock.calls[0].arguments[0], /Unused blog tags: art/);
  assert.deepEqual(Object.keys(pages), ["/blog/", "/ja/blog/"]);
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
  assert.deepEqual(page.post.tags, [{ name: "アート", icon: undefined }]);
  assert.equal(page.definitions, "[docs]: https://example.org/");
  assert.deepEqual(page.blocks[1], {
    src: "/content/blog/example/image/common/diagram.svg",
    alt: "図",
  });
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
    assert.deepEqual(page.posts[0].tags, [{ name, icon: url }]);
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
