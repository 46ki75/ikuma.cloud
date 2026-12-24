# ikuma.cloud

A static English (`/`) and Japanese (`/ja/`) site built with Solid 2, Elmethis, and Vite. Edit the shared copy in `src/pages.ts` and the landing page in `src/App.tsx` and `src/App.module.css`.

## Development

With [mise](https://mise.jdx.dev/) installed, run:

```sh
mise trust mise.toml
mise install node pnpm github:jdx/arbitre zizmor
mise run setup
mise run dev
```

Alternatively, use the Node.js 26 release pinned in `mise.toml` and the pnpm version in `package.json`. Run `pnpm install --frozen-lockfile`, `pnpm exec playwright install --only-shell chromium`, and `pnpm dev`.

`mise run check` runs `mise run lint:actions` (offline workflow checks with Arbitre and zizmor), `pnpm check` (formatting, lint, and types), then `pnpm test` (Vitest with coverage, then Playwright).

## Tests and reports

- `pnpm test:unit` runs Vitest unit and content integration tests in `src/` and `scripts/` (`*.test.ts` and `*.test.tsx`).
- `pnpm test:coverage` runs the same tests with V8 coverage. It counts all TypeScript and TSX source files in those directories, including untested files, but excludes declarations and tests. Playwright coverage is not included.
- `pnpm test:e2e` builds the site and runs `tests/*.spec.ts` in Chromium against the static output and the Vite dev server.

| Suite      | HTML report                          | Machine-readable report        |
| ---------- | ------------------------------------ | ------------------------------ |
| Vitest     | `reports/vitest/html/index.html`     | `reports/vitest/junit.xml`     |
| Coverage   | `reports/coverage/index.html`        | `reports/coverage/lcov.info`   |
| Playwright | `reports/playwright/html/index.html` | `reports/playwright/junit.xml` |

Open the HTML files directly in a browser. Reports stay outside `dist/` and are ignored by Git.

## Continuous integration

GitHub Actions runs `mise run check` on pull requests and pushes to `main`. On Ubuntu, `mise run setup -- --with-deps` also installs Chromium’s system libraries. Playwright starts Vite locally on the runner, so tests need no deployment or credentials.

The `test-reports` artifact retains available reports for one day, including results from failed tests. A separate job uses GitHub OIDC to upload Vitest’s LCOV coverage and both suites’ JUnit results to Codecov. No `CODECOV_TOKEN` secret is required. Fork and Dependabot pull requests keep the artifact but skip the Codecov job.

After changing action versions, regenerate `.github/workflows/actions.lock` with `gh actions-lock` and verify it with `gh actions-lock --verify` using the [GitHub CLI extension](https://github.com/github/gh-actions-lock).

## Managing tags

Define each tag once in `content/tags.yaml` using a stable ID and both translations. For a custom icon, commit an SVG to `content/icons/` and reference it relative to `tags.yaml`:

```yaml
illustration:
  name: { en: Illustration, ja: イラスト }
  icon: ./icons/illustration.svg
```

Both languages share the icon. Omit `icon` for a text-only tag. SVGs keep their own colors; the included icons use `CanvasText` and `color-scheme: light dark` to match the page theme. Only icons used by published posts are copied to `dist/`.

## Writing a post

Create `content/blog/<slug>/` using a stable, lowercase kebab-case slug. It becomes part of both URLs: `/blog/article/<slug>/` and `/ja/blog/article/<slug>/`. Each blog index lists posts by local publication date, newest first.

Keep shared settings in `article.yaml`. Reference tags by ID:

```yaml
tags: [it, ai]
featured: false
draft: true
```

Write `en.md` and `ja.md` in plain Markdown. Start each translation with its own YAML frontmatter. `updatedAt` and `cover` are optional. The title is the page heading, so start sections at `##`.

```md
---
title: A short title
description: A summary for the blog index and link previews.
publishedAt: 2026-06-01
updatedAt: 2026-06-02
cover: ./image/en/cover.webp
---

## First section

![A description of the diagram](./image/common/diagram.webp)
```

Commit optimized images with the post. Put shared files in `image/common/` and localized ones in `image/en/` or `image/ja/`. Put each image in its own paragraph with translated alt text. An optional image title becomes a visible caption, as in `![Alt text](./image/common/diagram.webp "Caption")`. Only referenced images are published; each must be at most 1 MB.

Drafts can be incomplete and are omitted from the site. Set `draft: false` to preview a post in `pnpm dev` and include it in the next build. Both translations must then pass validation. ElmMarkdown renders the body and highlights code at build time.

## Blog search

Search directly on `/blog/` or `/ja/blog/`. Share a search with `q` and repeated `tag` parameters, for example `/blog/?q=lambda&tag=aws&tag=rust`. Tag links use the stable IDs in `content/tags.yaml`, not translated names.

Every space-separated keyword and selected tag must match. Keywords use case-insensitive, Unicode-normalized substring matching. Matches in titles rank above tag names, descriptions, and article bodies, in that order. Ties keep the blog index order.

Typing updates results and the URL after a 150 ms pause. Enter, clearing the search, and tag changes apply immediately. Japanese IME input waits for composition to finish. Result transitions respect reduced motion preferences.

Browsing and tag filters use the prerendered article summaries. Only the first nonblank keyword query loads the current language’s `search.json`, which maps published slugs to plain article text. If it fails to load, metadata search and tag filtering still work. Without JavaScript, the blog lists all articles. Its `index.md` includes localized tags alongside each article.

## Markdown for agents

Every published directory has an `index.md` alongside `index.html`, including `/index.md`, `/ja/blog/index.md`, and `/blog/article/<slug>/index.md`. The path selects the format, not the `Accept` header. HTML links to its Markdown alternate and to `/llms.txt`, a bilingual directory of all published Markdown pages.

The build generates both formats from the same profile copy and validated articles. Markdown pages include the canonical HTML URL in YAML frontmatter. Article images use absolute public URLs. Drafts and the 404 page have no Markdown output.

## Static deployment

Run `pnpm build` and inspect the result with `pnpm preview`. After installing dependencies, the build needs no network access or credentials.

`src/config.ts` defines the site domain and default origin. Set `VITE_SITE_URL` at build time to override the origin for canonical, alternate-language, Open Graph, Markdown, and privacy URLs. Branding and email stay unchanged.

Publish `dist/` at the root of a static host. Serve directory indexes, `.md` as `text/markdown; charset=utf-8`, and `/llms.txt` as `text/plain; charset=utf-8`. Return `404.html` with HTTP 404 for missing paths. Do not use an SPA fallback.

The old `/blog/search/` and `/ja/blog/search/` pages are no longer generated. Development and preview redirect them to the corresponding blog indexes. The build emits `dist/_redirects` for compatible hosts. On other hosts, configure equivalent permanent redirects that preserve query strings to keep old links working.

The static build includes only the posts in this repository. The privacy policy still links to `/privacy` and `/ja/privacy` on the configured origin. Keep the old site serving unmigrated routes until they are moved.
