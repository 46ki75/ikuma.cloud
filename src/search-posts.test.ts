import { expect, test } from "vitest";
import type { Summary } from "virtual:blog";
import { searchPosts } from "./search-posts";

const art = { id: "art", name: "Art" };
const sketch = { id: "sketch", name: "Sketch" };
const base: Summary = {
  slug: "body",
  title: "Example",
  description: "A test post",
  publishedAt: "2026-06-01",
  featured: false,
  tags: [art],
};

test("keywords must all match and rank by title, tag, description, then article body", () => {
  const posts = [
    base,
    { ...base, slug: "summary", description: "sketch" },
    { ...base, slug: "tag", tags: [sketch] },
    { ...base, slug: "title", title: "Sketch" },
  ];
  const bodies = { body: "Sketch" };
  const find = (query: string) => searchPosts(posts, bodies, query, []).map((p) => p.slug);
  expect(find("ＳＫＥＴＣＨ")).toEqual(["title", "tag", "summary", "body"]);
  expect(find("art　sketch")).toEqual(["title", "summary", "body"]);
  expect(find("example")).toEqual(["body", "summary", "tag"]);
  expect(find("   ")).toEqual(["body", "summary", "tag", "title"]);
});

test("every selected tag is required even without a full-text index", () => {
  const both = { ...base, slug: "both", tags: [art, sketch] };
  const posts = [base, both, { ...base, slug: "sketch", tags: [sketch] }];
  expect(searchPosts(posts, undefined, "", ["sketch", "art"])).toEqual([both]);
  expect(searchPosts(posts, null, "sketch", ["art"])).toEqual([both]);
  expect(searchPosts(posts, null, "missing", ["art"])).toEqual([]);
});
