import { ElmButton, ElmHeading, ElmMdiIcon, ElmParagraph } from "@elmethis/solid";
import { mdiCheck, mdiMagnify } from "@mdi/js";
import { createMemo, createSignal, For, onSettled, Show } from "solid-js";
import type { BlogPage } from "virtual:blog";
import { AllPosts, PostList, TagLabel } from "./Blog";
import { pages } from "./pages";
import { searchIndexPath, searchPath, type Locale } from "./routes";
import { searchPosts } from "./search-posts";
import styles from "./Blog.module.css";
import controls from "./Search.module.css";

export function Search(props: {
  page: Extract<BlogPage, { kind: "search" }>;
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
  const results = createMemo(() => searchPosts(page.posts, bodies(), keywords(), selected()));

  // Static HTML always lists all articles. Read the request-specific query only after hydration.
  onSettled(() => {
    const restore = () => props.onQuery(location.search);
    restore();
    window.addEventListener("popstate", restore);
    fetch(searchIndexPath(locale))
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
    return () => window.removeEventListener("popstate", restore);
  });

  function update(q: string, tags: string[], replace = false) {
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    for (const tag of tags) next.append("tag", tag);
    const query = next.size ? `?${next}` : "";
    const url = searchPath(locale) + query;
    if (replace) history.replaceState(null, "", url);
    else history.pushState(null, "", url);
    props.onQuery(query);
  }

  function toggle(id: string) {
    const tags = selected();
    update(keywords(), tags.includes(id) ? tags.filter((tag) => tag !== id) : [...tags, id]);
  }

  return (
    <main class={`${styles.index} ${controls.search}`}>
      <AllPosts locale={locale} />
      <ElmHeading level={1} class={styles.title}>
        {text.search}
        <span aria-hidden="true">.</span>
      </ElmHeading>
      <ElmParagraph>{text.searchDescription}</ElmParagraph>
      <p class={controls.fallback}>{text.noScript}</p>
      <search class={controls.panel}>
        <label class={controls.field}>
          <ElmMdiIcon path={mdiMagnify} size="1.5rem" />
          <input
            type="search"
            name="q"
            aria-label={text.keywords}
            placeholder={text.keywords}
            value={keywords()}
            onInput={(event) => update(event.currentTarget.value, selected(), true)}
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
            {loading()
              ? text.loading
              : results().length
                ? `${text.results}: ${results().length}`
                : text.noResults}
          </div>
          <Show when={keywords() || selected().length}>
            <button type="button" class={controls.clear} onClick={() => update("", [])}>
              {text.clear}
            </button>
          </Show>
        </div>
      </search>
      <PostList posts={results()} locale={locale} />
    </main>
  );
}
