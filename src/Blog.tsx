import { ElmBlockImage, ElmHeading, ElmMarkdown, ElmMdiIcon, ElmParagraph } from "@elmethis/solid";
import { mdiArrowLeft, mdiArrowRight } from "@mdi/js";
import { For, NoHydration } from "solid-js";
import type { BlogPage } from "virtual:blog";
import { pages } from "./pages";
import { blogPath, type Locale } from "./routes";
import styles from "./Blog.module.css";

export function Blog(props: { page: BlogPage; locale: Locale }) {
  const { page, locale } = props;
  const text = pages[locale];
  if (page.kind === "index") {
    return (
      <main class={styles.index}>
        <ElmHeading level={1} class={styles.title}>
          {text.blog}
          <span aria-hidden="true">.</span>
        </ElmHeading>
        <ElmParagraph>{text.blogDescription}</ElmParagraph>
        <ul class={styles.list}>
          <For each={page.posts}>
            {(post) => (
              <li>
                <a class={styles.entry} href={blogPath(locale, post.slug)}>
                  {post.cover && <img src={post.cover} alt="" />}
                  <div>
                    <div class={styles.meta}>
                      <time datetime={post.publishedAt}>{post.publishedAt}</time>
                      {post.featured && <strong>{text.featured}</strong>}
                      {post.tags.length > 0 && (
                        <span class={styles.tags}>{post.tags.join(" · ")}</span>
                      )}
                    </div>
                    <ElmHeading level={2}>{post.title}</ElmHeading>
                    <ElmParagraph>{post.description}</ElmParagraph>
                  </div>
                  <ElmMdiIcon path={mdiArrowRight} size="1.45rem" />
                </a>
              </li>
            )}
          </For>
        </ul>
      </main>
    );
  }
  const { post, blocks } = page;
  // Keep the Markdown parser and Shiki's language bundles out of client JavaScript.
  function renderBlocks() {
    if (!import.meta.env.SSR) return;
    return blocks.map((block) =>
      typeof block === "string" ? (
        <ElmMarkdown markdown={block} class={styles.markdown} />
      ) : (
        <a href={block.src}>
          <ElmBlockImage src={block.src} alt={block.alt} enableModal={false} />
        </a>
      ),
    );
  }
  return (
    <main class={styles.reader}>
      <a class={styles.back} href={blogPath(locale)}>
        <ElmMdiIcon path={mdiArrowLeft} size="1.2em" /> {text.allPosts}
      </a>
      <article>
        <ElmHeading level={1} class={styles.title}>
          {post.title}
        </ElmHeading>
        <div class={styles.meta}>
          <time datetime={post.publishedAt}>{post.publishedAt}</time>
          {post.updatedAt && post.updatedAt !== post.publishedAt && (
            <span>
              {text.updated} <time datetime={post.updatedAt}>{post.updatedAt}</time>
            </span>
          )}
          {post.tags.length > 0 && <span class={styles.tags}>{post.tags.join(" · ")}</span>}
        </div>
        <div class={styles.body}>
          <NoHydration>{renderBlocks()}</NoHydration>
        </div>
      </article>
    </main>
  );
}
