export const localeRoots = { en: "/", ja: "/ja/" } as const;
export type Locale = keyof typeof localeRoots;
export const locales = Object.keys(localeRoots) as Locale[];

export const llmsPath = "/llms.txt";
export const markdownFile = "index.md";

export function markdownPath(pagePath: string) {
  return `${pagePath}${markdownFile}`;
}

export function blogPath(locale: Locale, slug?: string) {
  const root = `${localeRoots[locale]}blog/`;
  return slug ? `${root}article/${slug}/` : root;
}

export function searchPath(locale: Locale) {
  return `${blogPath(locale)}search/`;
}

export function searchIndexPath(locale: Locale) {
  return `${searchPath(locale)}index.json`;
}
