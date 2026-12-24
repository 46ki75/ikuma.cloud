import {
  ElmBlockImage,
  ElmHeading,
  ElmInlineIcon,
  ElmMarkdown,
  ElmMdiIcon,
  ElmParagraph,
} from "@elmethis/solid";
import { mdiArrowLeft, mdiArrowRight, mdiMagnify } from "@mdi/js";
import type { JSX } from "@solidjs/web";
import { For, NoHydration } from "solid-js";
import type { BlogPage, BlogTag, Summary } from "virtual:blog";
import { pages } from "./pages";
import { blogPath, searchPath, type Locale } from "./routes";
import styles from "./Blog.module.css";

export function TagLabel(props: { tag: BlogTag }) {
  return (
    <>
      {props.tag.icon && <ElmInlineIcon src={props.tag.icon} alt="" />}
      {props.tag.name}
    </>
  );
}

function PostTags(props: { tags: BlogTag[]; locale: Locale }) {
  if (!props.tags.length) return null;
  return (
    <span class={styles.tags}>
      <For each={props.tags}>
        {(tag) => (
          <a class={styles.tag} href={`${searchPath(props.locale)}?tag=${tag.id}`}>
            <TagLabel tag={tag} />
          </a>
        )}
      </For>
    </span>
  );
}

export function PostList(props: {
  posts: Summary[];
  locale: Locale;
  ref?: JSX.Ref<HTMLUListElement>;
}) {
  return (
    <ul class={styles.list} ref={props.ref}>
      <For each={props.posts}>
        {(post) => (
          <li class={styles.entry}>
            {post.cover && <img src={post.cover} alt="" />}
            <div>
              <div class={styles.meta}>
                <time datetime={post.publishedAt}>{post.publishedAt}</time>
                {post.featured && <strong>{pages[props.locale].featured}</strong>}
                <PostTags tags={post.tags} locale={props.locale} />
              </div>
              <ElmHeading level={2}>
                <a href={blogPath(props.locale, post.slug)}>{post.title}</a>
              </ElmHeading>
              <ElmParagraph>{post.description}</ElmParagraph>
            </div>
            <ElmMdiIcon path={mdiArrowRight} size="1.45rem" />
          </li>
        )}
      </For>
    </ul>
  );
}

export function AllPosts(props: { locale: Locale }) {
  return (
    <a class={styles.back} href={blogPath(props.locale)}>
      <ElmMdiIcon path={mdiArrowLeft} size="1.2em" /> {pages[props.locale].allPosts}
    </a>
  );
}

function SearchLink(props: { locale: Locale }) {
  return (
    <a class={styles.searchLink} href={searchPath(props.locale)}>
      <ElmMdiIcon path={mdiMagnify} size="1.3em" /> {pages[props.locale].search}
    </a>
  );
}

export function Blog(props: { page: Exclude<BlogPage, { kind: "search" }>; locale: Locale }) {
  const { page, locale } = props;
  const text = pages[locale];
  if (page.kind === "index") {
    return (
      <main class={styles.index}>
        <div class={styles.row}>
          <ElmHeading level={1} class={styles.title}>
            {text.blog}
            <span aria-hidden="true">.</span>
          </ElmHeading>
          <SearchLink locale={locale} />
        </div>
        <ElmParagraph>{text.blogDescription}</ElmParagraph>
        <PostList posts={page.posts} locale={locale} />
      </main>
    );
  }
  const { post, blocks, definitions } = page;
  // Keep the Markdown parser and Shiki's language bundles out of client JavaScript.
  function renderBlocks() {
    if (!import.meta.env.SSR) return;
    return blocks.map((block) =>
      typeof block === "string" ? (
        <ElmMarkdown markdown={`${block}\n\n${definitions}`} class={styles.markdown} />
      ) : (
        <a href={block.src}>
          <ElmBlockImage
            src={block.src}
            alt={block.alt}
            caption={block.title}
            enableModal={false}
          />
        </a>
      ),
    );
  }
  return (
    <main class={styles.reader}>
      <div class={styles.row}>
        <AllPosts locale={locale} />
        <SearchLink locale={locale} />
      </div>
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
          <PostTags tags={post.tags} locale={locale} />
        </div>
        <div class={styles.body}>
          <NoHydration>{renderBlocks()}</NoHydration>
        </div>
      </article>
    </main>
  );
}
