export const siteDomain = "ikuma.cloud";
export const siteOrigin = new URL(import.meta.env.VITE_SITE_URL || `https://www.${siteDomain}`)
  .origin;
