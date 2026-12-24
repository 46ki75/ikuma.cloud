import { getHydrationWriter, getRequestEvent, takeHydrationValue } from "@solidjs/web";
import blogPages, { type BlogPage } from "virtual:blog";
import { siteOrigin } from "./config";
import { blogPath, localeRoots, searchPath } from "./routes";

export const displayName = "Ikuma Yamashita";

export const pages = {
  en: {
    path: localeRoots.en,
    language: "English",
    location: "Tokyo, Japan",
    bio: "I’m a cloud engineer working with AWS. In my spare time, I contribute to open source projects in Rust and draw illustrations.",
    blog: "Blog",
    blogDescription: "Notes on cloud engineering, software development, and illustration.",
    allPosts: "All posts",
    search: "Search articles",
    searchDescription: "Search titles, descriptions, tags, and article text.",
    keywords: "Keywords",
    matchTags: "Match all selected tags",
    clear: "Clear all",
    loading: "Searching…",
    searchError: "Full text is unavailable. Searching titles, descriptions, and tags only.",
    noResults: "No articles found. Try another keyword or remove a tag.",
    results: "Results",
    noScript: "Search requires JavaScript. All articles are listed below.",
    updated: "Updated",
    featured: "Featured",
    readBlog: "Read the blog",
    contact: "Get in touch",
    theme: "Toggle color theme",
    profiles: "Find me on",
    privacy: "Privacy policy",
    source: "Source code",
  },
  ja: {
    path: localeRoots.ja,
    language: "日本語",
    location: "日本・東京",
    bio: "AWS でインフラを構築するクラウドエンジニアです。趣味で Rust のオープンソース開発に参加したり、イラストを描いたりしています。",
    blog: "ブログ",
    blogDescription: "クラウド、ソフトウェア開発、イラストについての記録。",
    allPosts: "記事一覧",
    search: "記事を検索",
    searchDescription: "タイトル、概要、タグ、本文から記事を検索できます。",
    keywords: "キーワード",
    matchTags: "選択したタグをすべて含む記事",
    clear: "すべてクリア",
    loading: "検索中…",
    searchError: "本文を読み込めませんでした。タイトル、概要、タグのみを検索します。",
    noResults: "記事が見つかりません。キーワードを変えるか、タグを外してください。",
    results: "検索結果",
    noScript: "検索には JavaScript が必要です。ここではすべての記事を表示しています。",
    updated: "更新",
    featured: "おすすめ",
    readBlog: "ブログを読む",
    contact: "お問い合わせ",
    theme: "テーマを切り替える",
    profiles: "ソーシャルリンク",
    privacy: "プライバシーポリシー",
    source: "ソースコード",
  },
} as const;

export function currentPage() {
  const url = getRequestEvent()?.request.url ?? window.location.href;
  const path = new URL(url).pathname.replace(/\/index\.html$/, "/").replace(/\/?$/, "/");
  if (import.meta.env.SSR) {
    const page = blogPages[path];
    if (page) {
      // Article bodies are already rendered inside NoHydration.
      const data = page.kind === "article" ? { ...page, blocks: [], definitions: "" } : page;
      getHydrationWriter()?.write("blog:page", data);
    }
  } else if (!blogPages[path]) {
    // Document and App share this lookup. Solid consumes the value on the first read.
    const data = takeHydrationValue<BlogPage>("blog:page");
    if (data?.status === "resolved") blogPages[path] = data.value;
  }
  return pageAt(path);
}

export function pageAt(path: string) {
  const blog = blogPages[path];
  const notFound = !blog && path !== localeRoots.en && path !== localeRoots.ja;
  const locale = !notFound && path.startsWith(localeRoots.ja) ? "ja" : "en";
  const alternate = locale === "en" ? "ja" : "en";
  const post = blog?.kind === "article" ? blog.post : undefined;
  const search = blog?.kind === "search";
  const paths = search
    ? { en: searchPath("en"), ja: searchPath("ja") }
    : blog
      ? { en: blogPath("en", post?.slug), ja: blogPath("ja", post?.slug) }
      : localeRoots;
  const text = pages[locale];
  const name = search ? text.search : (post?.title ?? (blog ? text.blog : displayName));
  const description = search
    ? text.searchDescription
    : (post?.description ?? (blog ? text.blogDescription : text.bio));
  const canonical = siteOrigin + paths[locale];
  return {
    locale,
    text,
    alternate,
    paths,
    blog,
    post,
    notFound,
    name,
    description,
    canonical,
  } as const;
}
