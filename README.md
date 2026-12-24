# ikuma.cloud

English (`/`) and Japanese (`/ja/`) landing pages built with Solid 2, Elmethis, and Vite. Edit the copy in `src/pages.ts` and the layout in `src/App.tsx` and `src/App.module.css`.

## Development

With [mise](https://mise.jdx.dev/) installed, run:

```sh
mise trust mise.toml
mise install node pnpm
mise run setup
mise run dev
```

Alternatively, use Node.js 24 and the pnpm version in `package.json`. Run `pnpm install --frozen-lockfile`, `pnpm exec playwright install --only-shell chromium`, and `pnpm dev`.

- `pnpm check` checks formatting, lint, and types.
- `pnpm test` builds the site, tests the static output in Chromium, and checks for style shifts on the Vite dev server.
- `mise run check` runs both.

## Static deployment

Run `pnpm build` and inspect the result with `pnpm preview`. After installing dependencies, the build needs no network access or credentials.

`src/config.ts` defines the site domain and default origin. Set `VITE_SITE_URL` at build time to override the origin for canonical, alternate-language, and Open Graph URLs as well as blog and privacy links. Branding and email stay unchanged.

Publish `dist/` at the root of a static host. Serve directory indexes and return `404.html` with HTTP 404 for missing paths. Do not use an SPA fallback.

The static build does not include the blog or privacy policy. Make sure the configured origin serves those routes in both languages.
