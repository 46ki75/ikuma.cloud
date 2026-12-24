declare module "virtual:blog" {
  export type BlogPage = import("../scripts/blog").BlogPage;
  export type Summary = import("../scripts/blog").Summary;
  export type BlogTag = import("../scripts/blog").BlogTag;
  const pages: Partial<Record<string, BlogPage>>;
  export default pages;
}
