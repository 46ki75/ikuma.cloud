import "@elmethis/core/tokens.css";
import { ElmHeading, ElmMdiIcon, ElmParagraph, ElmToggleTheme } from "@elmethis/solid";
import {
  mdiArrowTopRight,
  mdiEmailOutline,
  mdiGithub,
  mdiLinkedin,
  mdiMapMarkerOutline,
  mdiWeb,
} from "@mdi/js";
import { siteDomain, siteOrigin } from "./config";
import { currentPage, displayName, pages } from "./pages";
import signature from "./assets/signature.webp";
import styles from "./App.module.css";

function Arrow() {
  return <ElmMdiIcon path={mdiArrowTopRight} size="1.15em" />;
}

function Talks() {
  return (
    <a class={styles.talks} href="https://speakerdeck.com/ikuma">
      Speaker Deck <Arrow />
    </a>
  );
}

function Profiles(props: { label: string }) {
  return (
    <nav class={styles.profiles} aria-label={props.label}>
      <a href="https://github.com/46ki75">
        <ElmMdiIcon path={mdiGithub} size="1.5em" /> GitHub
      </a>
      <a href="https://x.com/ikuma_cloud">
        <span class={styles.x} aria-hidden="true" /> X
      </a>
      <a href="https://www.pixiv.net/en/users/120506329">
        <span class={styles.pixiv} aria-hidden="true" /> pixiv
      </a>
      <a href="https://www.linkedin.com/in/ikuma-yamashita-b3080a344/">
        <ElmMdiIcon path={mdiLinkedin} size="1.55em" /> LinkedIn
      </a>
    </nav>
  );
}

export default function App() {
  const { text, alternate, notFound } = currentPage();
  const localeBase = siteOrigin + text.path;
  const blog = `${localeBase}blog`;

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
          <a href={blog}>
            {text.blog} <Arrow />
          </a>
          <Talks />
        </nav>
        <div class={styles.settings}>
          <a href={pages[alternate].path} lang={alternate} hreflang={alternate}>
            <ElmMdiIcon path={mdiWeb} size="1.3em" /> {pages[alternate].language}
          </a>
          <ElmToggleTheme class={styles.theme} size="2.5rem" aria-label={text.theme} />
        </div>
      </header>

      {notFound ? (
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
              <a class={styles.primary} href={blog}>
                {text.readBlog} <Arrow />
              </a>
              <a href={`mailto:me@${siteDomain}`}>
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
        <a href={`${localeBase}privacy`}>{text.privacy}</a>
        <a href="https://github.com/46ki75/ikuma.cloud">
          {text.source} <Arrow />
        </a>
      </footer>
    </div>
  );
}
