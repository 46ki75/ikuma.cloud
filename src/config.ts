export const siteDomain = "ikuma.cloud";
export const siteOrigin = new URL(import.meta.env.VITE_SITE_URL || `https://www.${siteDomain}`)
  .origin;

export const contactUrl = `mailto:me@${siteDomain}`;
export const profileLinks = {
  GitHub: "https://github.com/46ki75",
  X: "https://x.com/ikuma_cloud",
  pixiv: "https://www.pixiv.net/en/users/120506329",
  LinkedIn: "https://www.linkedin.com/in/ikuma-yamashita-b3080a344/",
  "Speaker Deck": "https://speakerdeck.com/ikuma",
};
