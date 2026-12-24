import { readFileSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { load } from "js-yaml";
import { marked } from "marked";
import { z } from "zod";
import { blogPath, locales, searchPath, type Locale } from "../src/routes.ts";

const id = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const label = z.string().trim().min(1);
const tagRegistry = z.record(
  id,
  z
    .object({
      name: z.object({ en: label, ja: label }),
      icon: z
        .string()
        .regex(/^\.\/icons\/[\w.-]+\.svg$/, "Expected ./icons/<filename>.svg")
        .optional(),
    })
    .strict(),
);
const shared = z
  .object({
    tags: z.array(id).refine((ids) => new Set(ids).size === ids.length, "Duplicate tag"),
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
  })
  .strict();
const metadata = z
  .object({
    title: label,
    description: label,
    publishedAt: z.string().date(),
    updatedAt: z.string().date().optional(),
    cover: label.optional(),
  })
  .strict()
  .refine(
    (post) => !post.updatedAt || post.updatedAt >= post.publishedAt,
    "Update predates publication",
  );

export type BlogTag = { id: string; name: string; icon?: string };
export type Summary = z.infer<typeof metadata> & {
  slug: string;
  tags: BlogTag[];
  featured: boolean;
};
type Block = string | { src: string; alt: string; title?: string };
export type BlogPage =
  | { kind: "index"; posts: Summary[] }
  | { kind: "search"; posts: Summary[]; tags: BlogTag[] }
  | { kind: "article"; post: Summary; blocks: Block[]; definitions: string };

function parseYaml<T>(
  path: string,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  source = readFileSync(path, "utf8"),
) {
  const result = schema.safeParse(load(source, { filename: path }));
  if (!result.success) throw new Error(`${path}: ${result.error.message}`);
  return result.data;
}

// ElmMarkdown maps images to <figure>. Keep standalone images outside its <p>
// elements so the browser doesn't rearrange server HTML before hydration.
function parseBody(source: string, resolveImage: (path: string) => string) {
  const blocks: Block[] = [];
  const tokens = marked.lexer(source, { gfm: true });
  const links = new Set<string>();
  const text: string[] = [];
  let markdown = "";
  function flush() {
    if (markdown.trim()) blocks.push(markdown.replace(/^\n+/, "").trimEnd());
    markdown = "";
  }
  for (const token of tokens) {
    if (token.type === "def") continue;
    const image = token.type === "paragraph" && token.tokens?.length === 1 && token.tokens[0];
    if (image && image.type === "image") {
      flush();
      text.push(image.text, image.title ?? "");
      blocks.push({
        src: resolveImage(image.href),
        alt: image.text,
        ...(image.title && { title: image.title }),
      });
      continue;
    }
    // Keep adjacent inline text together, but never join words across table cells.
    const groups =
      token.type === "table"
        ? [...token.header, ...token.rows.flat()].map((cell) => cell.tokens)
        : [[token]];
    for (const group of groups) {
      let content = "";
      marked.walkTokens(group, (child) => {
        switch (child.type) {
          case "link":
            links.add(child.href);
            break;
          case "image":
            throw new Error(`Put image ${child.href} in its own paragraph`);
          case "list_item":
          case "br":
          case "space":
            content += " ";
            break;
          case "code":
          case "codespan":
          case "escape":
          case "text":
            if (child.type !== "text" || !child.tokens?.length) content += child.text;
        }
      });
      text.push(content);
    }
    markdown += token.raw;
  }
  flush();
  // ElmMarkdown needs the references in each fragment, but the full document needs them once.
  // Image references have already been resolved to public assets.
  const definitions = tokens
    .filter((t) => t.type === "def" && links.has(t.href))
    .map((t) => t.raw.trimEnd())
    .join("\n");
  return { blocks, definitions, searchText: text.join(" ").replace(/\s+/g, " ").trim() };
}

function imageFile(file: string, path: string) {
  const local = join(dirname(file), path);
  const stat = statSync(local, { throwIfNoEntry: false });
  if (!stat?.isFile() || stat.size > 1_000_000) {
    throw new Error(`${file}: missing image or over 1 MB: ${path}`);
  }
  return local;
}

function readTags(root: string) {
  const file = join(root, "tags.yaml");
  const tags = parseYaml(file, tagRegistry);
  return new Map(
    Object.entries(tags).map(([key, { name, icon }]) => [
      key,
      {
        id: key,
        name,
        icon: icon ? { url: `/content/${icon.slice(2)}`, file: imageFile(file, icon) } : undefined,
      },
    ]),
  );
}

function readTranslation(folder: string, locale: Locale, assets: Map<string, string>) {
  const file = join(folder, `${locale}.md`);
  const source = readFileSync(file, "utf8").replaceAll("\r\n", "\n");
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]+)$/.exec(source);
  if (!match || !match[2].trim()) {
    throw new Error(`${file}: expected YAML frontmatter and Markdown body`);
  }
  const front = parseYaml(file, metadata, match[1]);

  function resolveImage(path: string) {
    const parts = /^\.\/image\/(common|en|ja)\/[\w.-]+\.(?:webp|png|jpe?g|avif|svg)$/.exec(path);
    if (!parts || (parts[1] !== locale && parts[1] !== "common")) {
      throw new Error(`${file}: expected ./image/common/ or ./image/${locale}/, got ${path}`);
    }
    const url = `/content/blog/${basename(folder)}/${path.slice(2)}`;
    assets.set(url, imageFile(file, path));
    return url;
  }

  const cover = front.cover && resolveImage(front.cover);
  return { front: { ...front, cover }, ...parseBody(match[2], resolveImage) };
}

export function readBlog(root = "content") {
  const registry = readTags(root);
  const unused = new Set(registry.keys());
  const pages: Record<string, BlogPage> = {};
  const assets = new Map<string, string>();
  const posts: Record<Locale, Summary[]> = { en: [], ja: [] };
  const search: Record<Locale, Record<string, string>> = { en: {}, ja: {} };
  const directory = join(root, "blog");
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const slug = entry.name;
    if (!id.safeParse(slug).success) throw new Error(`Invalid blog slug: ${slug}`);
    const folder = join(directory, slug);
    const article = parseYaml(join(folder, "article.yaml"), shared);
    if (article.draft) continue;
    const tags = article.tags.map((key) => {
      const tag = registry.get(key);
      if (!tag) throw new Error(`${slug}: unknown tag ${key}`);
      if (tag.icon) assets.set(tag.icon.url, tag.icon.file);
      unused.delete(key);
      return tag;
    });
    for (const locale of locales) {
      const { front, searchText, ...body } = readTranslation(folder, locale, assets);
      search[locale][slug] = searchText;
      const post: Summary = {
        ...front,
        slug,
        tags: tags.map(({ id, name, icon }) => ({ id, name: name[locale], icon: icon?.url })),
        featured: article.featured,
      };
      posts[locale].push(post);
      pages[blogPath(locale, slug)] = { kind: "article", post, ...body };
    }
  }
  if (unused.size) console.warn(`Unused blog tags: ${[...unused].join(", ")}`);
  for (const locale of locales) {
    posts[locale].sort(
      (a, b) =>
        b.publishedAt.localeCompare(a.publishedAt, "en") || a.slug.localeCompare(b.slug, "en"),
    );
    pages[blogPath(locale)] = { kind: "index", posts: posts[locale] };
    const tags = new Map(
      posts[locale].flatMap((post) => post.tags.map((tag) => [tag.id, tag] as const)),
    );
    pages[searchPath(locale)] = {
      kind: "search",
      posts: posts[locale],
      tags: [...tags.values()].sort((a, b) => a.name.localeCompare(b.name, locale)),
    };
  }
  return { pages, assets, search };
}
