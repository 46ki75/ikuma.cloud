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
  return { write, read: () => readBlog(root) };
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
  assert.deepEqual(page.post.tags, ["アート"]);
  assert.match(String(page.blocks[0]), /\[docs\]: https:\/\/example.org/);
  assert.deepEqual(page.blocks[1], {
    src: "/content/blog/example/image/common/diagram.svg",
    alt: "図",
  });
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

test("tag IDs must be unique and listed in tags.yaml", (t) => {
  const { write, read } = fixture(t);
  write("ja.md", source);
  write("article.yaml", "tags: [art, art]");
  assert.throws(read, /Duplicate tag/);
  write("article.yaml", "tags: [typo]");
  assert.throws(read, /unknown tag typo/);
});
