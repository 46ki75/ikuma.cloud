import "@elmethis/core/tokens.css";
import { ElmHeading, ElmMdiIcon, ElmParagraph, ElmToggleTheme } from "@elmethis/solid";
import {
  mdiArrowRight,
  mdiArrowTopRight,
  mdiEmailOutline,
  mdiGithub,
  mdiLinkedin,
  mdiMapMarkerOutline,
  mdiWeb,
} from "@mdi/js";
import { createSignal } from "solid-js";
import { BlogArticle } from "./Blog";
import { BlogIndex } from "./BlogIndex";
import { contactUrl, profileLinks, siteDomain, siteOrigin } from "./config";
import { blogPath } from "./routes";
import { currentPage, displayName, pages } from "./pages";
import signature from "./assets/signature.webp";
import styles from "./App.module.css";

function Arrow() {
  return <ElmMdiIcon path={mdiArrowTopRight} size="1.15em" />;
}

function Talks() {
  return (
    <a class={styles.talks} href={profileLinks["Speaker Deck"]}>
      Speaker Deck <Arrow />
    </a>
  );
}

function Profiles(props: { label: string }) {
  return (
    <nav class={styles.profiles} aria-label={props.label}>
      <a href={profileLinks.GitHub}>
        <ElmMdiIcon path={mdiGithub} size="1.5em" /> GitHub
      </a>
      <a href={profileLinks.X}>
        <span class={styles.x} aria-hidden="true" /> X
      </a>
      <a href={profileLinks.pixiv}>
        <span class={styles.pixiv} aria-hidden="true" /> pixiv
      </a>
      <a href={profileLinks.LinkedIn}>
        <ElmMdiIcon path={mdiLinkedin} size="1.55em" /> LinkedIn
      </a>
    </nav>
  );
}

export default function App() {
  const { locale, text, alternate, paths, blog, notFound } = currentPage();
  const blogUrl = blogPath(locale);
  const [searchQuery, setSearchQuery] = createSignal("");

  return (
    <div class={styles.page}>
      <header class={styles.header}>
        <a class={styles.brand} href={text.path}>
          <svg viewBox="0 0 48 40" width="36" height="30" aria-hidden="true">
            <use href="/mark.svg#mark" />
          </svg>
          {siteDomain}
        </a>
        <nav class={styles.menu}>
          <a href={blogUrl}>{text.blog}</a>
          <Talks />
        </nav>
        <div class={styles.settings}>
          <a href={paths[alternate] + searchQuery()} lang={alternate} hreflang={alternate}>
            <ElmMdiIcon path={mdiWeb} size="1.3em" /> {pages[alternate].language}
          </a>
          <ElmToggleTheme class={styles.theme} size="2.5rem" aria-label={text.theme} />
        </div>
      </header>

      {blog?.kind === "index" ? (
        <BlogIndex page={blog} locale={locale} query={searchQuery()} onQuery={setSearchQuery} />
      ) : blog ? (
        <BlogArticle page={blog} locale={locale} />
      ) : notFound ? (
        <main class={styles.notFound}>
          <h1>404 · Page not found</h1>
          <a href="/">Back to the home page</a>
        </main>
      ) : (
        <main class={styles.hero}>
          <div class={styles.intro}>
            <div class={styles.location}>
              <ElmMdiIcon path={mdiMapMarkerOutline} size="1.35em" /> {text.location}
            </div>
            <ElmHeading level={1} class={styles.name} lang="en">
              <img class={styles.signature} src={signature} width="320" height="160" alt="" />
              {displayName}
              <span aria-hidden="true">.</span>
            </ElmHeading>
            <ElmParagraph class={styles.bio}>{text.bio}</ElmParagraph>
            <div class={styles.actions}>
              <a class={styles.primary} href={blogUrl}>
                {text.readBlog} <ElmMdiIcon path={mdiArrowRight} size="1.15em" />
              </a>
              <a href={contactUrl}>
                <ElmMdiIcon path={mdiEmailOutline} size="1.25em" /> {text.contact}
              </a>
            </div>
          </div>
          <Profiles label={text.profiles} />
          <div class={styles.mascot} aria-hidden="true" />
        </main>
      )}

      <footer class={styles.footer}>
        <span lang="en">
          © {new Date().getFullYear()} {displayName}
        </span>
        <Talks />
        <a href={`${siteOrigin}${text.path}privacy`}>{text.privacy}</a>
        <a href="https://github.com/46ki75/ikuma.cloud">
          {text.source} <Arrow />
        </a>
      </footer>
    </div>
  );
}
