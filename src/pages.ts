import { getRequestEvent } from "@solidjs/web";

export const displayName = "Ikuma Yamashita";

export const pages = {
  en: {
    path: "/",
    language: "English",
    location: "Tokyo, Japan",
    bio: "I’m a cloud engineer working with AWS. In my spare time, I contribute to open source projects in Rust and draw illustrations.",
    blog: "Blog",
    readBlog: "Read the blog",
    contact: "Get in touch",
    theme: "Toggle color theme",
    profiles: "Find me on",
    privacy: "Privacy policy",
    source: "Source code",
  },
  ja: {
    path: "/ja/",
    language: "日本語",
    location: "日本・東京",
    bio: "AWS でインフラを構築するクラウドエンジニアです。趣味で Rust のオープンソース開発に参加したり、イラストを描いたりしています。",
    blog: "ブログ",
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
  const path = new URL(url).pathname.replace(/\/index\.html$/, "/");
  const locale = path === "/ja" || path === pages.ja.path ? "ja" : "en";
  return {
    locale,
    text: pages[locale],
    alternate: locale === "en" ? "ja" : "en",
    notFound: path !== "/" && locale !== "ja",
  } as const;
}
