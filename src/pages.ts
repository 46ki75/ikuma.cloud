import { getHydrationWriter, getRequestEvent, takeHydrationValue } from "@solidjs/web";
import blogPages, { type BlogPage } from "virtual:blog";
import { blogPath, localeRoots } from "./routes";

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

function blogPage(path: string) {
  if (import.meta.env.SSR) {
    const page = blogPages[path];
    if (page) {
      // Article bodies are already rendered inside NoHydration.
      const data = page.kind === "article" ? { ...page, blocks: [] } : page;
      getHydrationWriter()?.write("blog:page", data);
    }
  } else if (!blogPages[path]) {
    // Document and App share this lookup. Solid consumes the value on the first read.
    const data = takeHydrationValue<BlogPage>("blog:page");
    if (data?.status === "resolved") blogPages[path] = data.value;
  }
  return blogPages[path];
}

export function currentPage() {
  const url = getRequestEvent()?.request.url ?? window.location.href;
  const path = new URL(url).pathname.replace(/\/index\.html$/, "/").replace(/\/?$/, "/");
  const blog = blogPage(path);
  const notFound = !blog && path !== localeRoots.en && path !== localeRoots.ja;
  const locale = !notFound && path.startsWith(localeRoots.ja) ? "ja" : "en";
  const alternate = locale === "en" ? "ja" : "en";
  const slug = blog?.kind === "article" ? blog.post.slug : undefined;
  const paths = blog ? { en: blogPath("en", slug), ja: blogPath("ja", slug) } : localeRoots;
  return { locale, text: pages[locale], alternate, paths, blog, notFound } as const;
}
