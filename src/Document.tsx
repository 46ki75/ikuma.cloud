import dmSans from "@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2?url";
import { HydrationScript } from "@solidjs/web";
import type { ParentProps } from "solid-js";
import { siteDomain, siteOrigin } from "./config";
import { currentPage, displayName, pages } from "./pages";

// ElmToggleTheme restores its preference after hydration. Match it before first paint, too.
const initialTheme = `try {
  const theme = localStorage.getItem("elmethis-theme");
  if (theme === "light" || theme === "dark") document.documentElement.style.colorScheme = theme;
} catch {}`;

export default function Document(props: ParentProps) {
  const { locale, text, notFound } = currentPage();
  const title = notFound ? "Page not found" : `${displayName} · ${siteDomain}`;
  const canonical = siteOrigin + text.path;
  return (
    <html lang={locale}>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light dark" />
        <script>{initialTheme}</script>
        <link rel="preload" as="font" type="font/woff2" href={dmSans} crossorigin="anonymous" />
        <link rel="icon" href="/mark.svg" type="image/svg+xml" />
        <title>{title}</title>
        {notFound ? (
          <meta name="robots" content="noindex" />
        ) : (
          <>
            <meta name="description" content={text.bio} />
            <link rel="canonical" href={canonical} />
            <link rel="alternate" hreflang="en" href={siteOrigin + pages.en.path} />
            <link rel="alternate" hreflang="ja" href={siteOrigin + pages.ja.path} />
            <link rel="alternate" hreflang="x-default" href={siteOrigin + pages.en.path} />
            <meta property="og:type" content="profile" />
            <meta property="og:title" content={title} />
            <meta property="og:description" content={text.bio} />
            <meta property="og:url" content={canonical} />
            <meta property="og:image" content={`${siteOrigin}/preview.png`} />
          </>
        )}
        <HydrationScript />
      </head>
      <body>{props.children}</body>
    </html>
  );
}
