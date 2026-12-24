import articleStyles from "@elmethis/solid/style.css?url";
import dmSans from "@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2?url";
import { HydrationScript } from "@solidjs/web";
import type { ParentProps } from "solid-js";
import { siteDomain, siteOrigin } from "./config";
import { currentPage } from "./pages";
import { llmsPath, markdownPath } from "./routes";

// ElmToggleTheme restores its preference after hydration. Match it before first paint, too.
const initialTheme = `try {
  const theme = localStorage.getItem("elmethis-theme");
  if (theme === "light" || theme === "dark") document.documentElement.style.colorScheme = theme;
} catch {}`;

export default function Document(props: ParentProps) {
  const { locale, paths, blog, post, notFound, name, description, canonical } = currentPage();
  const title = notFound ? "Page not found" : `${name} · ${siteDomain}`;
  return (
    <html lang={locale}>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light dark" />
        <script>{initialTheme}</script>
        <link rel="preload" as="font" type="font/woff2" href={dmSans} crossorigin="anonymous" />
        <link rel="icon" href="/mark.svg" type="image/svg+xml" />
        {/* Server-only ElmMarkdown has no client import to pull in its component CSS. */}
        {post && <link rel="stylesheet" href={articleStyles} />}
        <title>{title}</title>
        {notFound ? (
          <meta name="robots" content="noindex" />
        ) : (
          <>
            {blog?.kind === "search" && <meta name="robots" content="noindex" />}
            <meta name="description" content={description} />
            <link rel="canonical" href={canonical} />
            <link rel="alternate" type="text/markdown" href={markdownPath(paths[locale])} />
            <link rel="describedby" href={llmsPath} />
            <link rel="alternate" hreflang="en" href={siteOrigin + paths.en} />
            <link rel="alternate" hreflang="ja" href={siteOrigin + paths.ja} />
            <link rel="alternate" hreflang="x-default" href={siteOrigin + paths.en} />
            <meta property="og:type" content={post ? "article" : blog ? "website" : "profile"} />
            <meta property="og:title" content={title} />
            <meta property="og:description" content={description} />
            <meta property="og:url" content={canonical} />
            <meta property="og:image" content={siteOrigin + (post?.cover ?? "/preview.png")} />
          </>
        )}
        <HydrationScript />
      </head>
      <body>{props.children}</body>
    </html>
  );
}
