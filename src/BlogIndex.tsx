import { ElmButton, ElmHeading, ElmMdiIcon, ElmParagraph } from "@elmethis/solid";
import { mdiCheck, mdiMagnify } from "@mdi/js";
import { createMemo, createSignal, For, onSettled, Show } from "solid-js";
import type { BlogPage } from "virtual:blog";
import { PostList, TagLabel } from "./Blog";
import { pages } from "./pages";
import { blogPath, searchIndexPath, type Locale } from "./routes";
import { searchPosts } from "./search-posts";
import styles from "./Blog.module.css";
import controls from "./Search.module.css";

export function BlogIndex(props: {
  page: Extract<BlogPage, { kind: "index" }>;
  locale: Locale;
  query: string;
  onQuery: (query: string) => void;
}) {
  const { page, locale } = props;
  const text = pages[locale];
  const [bodies, setBodies] = createSignal<Record<string, string> | null>();
  const params = createMemo(() => new URLSearchParams(props.query));
  const keywords = () => params().get("q") ?? "";
  const selected = createMemo(() =>
    [...new Set(params().getAll("tag"))].filter((id) => page.tags.some((tag) => tag.id === id)),
  );
  const loading = () => keywords().trim() !== "" && bodies() === undefined;
  const results = createMemo(() =>
    searchPosts(page.posts, bodies(), loading() ? "" : keywords(), selected()),
  );

  function status() {
    if (loading()) return text.loading;
    if (!keywords().trim() && !selected().length) return text.articleCount(page.posts.length);
    return results().length ? `${text.results}: ${results().length}` : text.noResults;
  }

  // Keep typing local until the results and shareable URL can update together.
  const [draft, setDraft] = createSignal<string>();
  const input = () => draft() ?? keywords();
  let timer: number | undefined;
  let list: HTMLUListElement | undefined;
  let indexRequested = false;

  function restore() {
    clearTimeout(timer);
    setDraft(undefined);
    props.onQuery(location.search);

    // Browsing and tag-only filtering need just the prerendered summaries.
    if (indexRequested || !new URLSearchParams(location.search).get("q")?.trim()) return;
    indexRequested = true;
    return fetch(searchIndexPath(locale))
      .then((response) => {
        if (!response.ok) throw new Error(response.statusText);
        return response.json();
      })
      .then((index) => {
        if (!page.posts.every((post) => typeof index[post.slug] === "string"))
          throw new Error("Incomplete search index");
        setBodies(index);
      })
      .catch(() => setBodies(null));
  }

  // Static HTML always lists all articles. Read the request-specific query only after hydration.
  onSettled(() => {
    const indexReady = restore();
    window.addEventListener("popstate", restore);

    // Don't animate the initial filter or the arrival of full-text matches on shared URLs.
    let destroy: (() => void) | undefined;
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      Promise.all([indexReady, import("@formkit/auto-animate")])
        .then(([, { default: autoAnimate }]) => {
          if (list?.isConnected)
            destroy = autoAnimate(list, { duration: 180, easing: "ease-out" }).destroy;
        })
        .catch((error) => console.warn("Search animations unavailable", error));
    }
    return () => {
      clearTimeout(timer);
      window.removeEventListener("popstate", restore);
      destroy?.();
    };
  });

  function update(q: string, tags: string[], replace = false) {
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    for (const tag of tags) next.append("tag", tag);
    const query = next.size ? `?${next}` : "";
    const url = blogPath(locale) + query;
    if (replace || query === location.search) history.replaceState(null, "", url);
    else history.pushState(null, "", url);
    restore();
  }

  function edit(q: string) {
    clearTimeout(timer);
    if (!q) return update("", selected(), true);
    setDraft(q);
    timer = window.setTimeout(() => update(q, selected(), true), 150);
  }

  function toggle(id: string) {
    const tags = selected();
    update(input(), tags.includes(id) ? tags.filter((tag) => tag !== id) : [...tags, id]);
  }

  return (
    <main class={styles.index}>
      <ElmHeading level={1} class={styles.title}>
        {text.blog}
        <span aria-hidden="true">.</span>
      </ElmHeading>
      <ElmParagraph>{text.blogDescription}</ElmParagraph>
      <p class={controls.fallback}>{text.noScript}</p>
      <search class={controls.panel}>
        <label class={controls.field}>
          <ElmMdiIcon path={mdiMagnify} size="1.5rem" />
          <input
            type="search"
            name="q"
            aria-label={text.search}
            placeholder={text.search}
            value={input()}
            onCompositionStart={() => clearTimeout(timer)}
            onCompositionEnd={(event) => edit(event.currentTarget.value)}
            onInput={(event) => {
              if (!event.isComposing) edit(event.currentTarget.value);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.isComposing)
                update(event.currentTarget.value, selected(), true);
            }}
          />
        </label>
        <Show when={page.tags.length > 0}>
          <fieldset class={controls.tags}>
            <legend>{text.matchTags}</legend>
            <For each={page.tags}>
              {(tag) => {
                const active = () => selected().includes(tag.id);
                return (
                  <ElmButton
                    type="button"
                    class={controls.filter}
                    aria-pressed={active() ? "true" : "false"}
                    onClick={() => toggle(tag.id)}
                  >
                    <Show when={active()} fallback={<TagLabel tag={tag} />}>
                      <ElmMdiIcon path={mdiCheck} size="0.95lh" />
                      {tag.name}
                    </Show>
                  </ElmButton>
                );
              }}
            </For>
          </fieldset>
        </Show>
        <div class={controls.summary}>
          <div role="status">
            <Show when={bodies() === null && keywords().trim() !== ""}>
              <p>{text.searchError}</p>
            </Show>
            {status()}
          </div>
          <Show when={input() || selected().length}>
            <button type="button" class={controls.clear} onClick={() => update("", [])}>
              {text.clear}
            </button>
          </Show>
        </div>
      </search>
      <PostList
        posts={results()}
        locale={locale}
        ref={(element) => {
          list = element;
        }}
      />
    </main>
  );
}
