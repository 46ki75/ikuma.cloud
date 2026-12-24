import type { StartMiddleware } from "@solidjs/vite-plugin";
import { dump } from "js-yaml";
import { contactUrl, profileLinks, siteOrigin } from "./config";
import { displayName, pageAt, pages } from "./pages";
import { blogPath, llmsPath, locales, markdownFile, markdownPath, searchPath } from "./routes";

function label(text: string) {
  return text.replaceAll(/\r?\n/g, " ").replaceAll(/[\\[\]]/g, "\\$&");
}

function link(title: string, path: string) {
  return `[${label(title)}](${siteOrigin}${markdownPath(path)})`;
}

function llmsDirectory() {
  const lines = [`# ${displayName}`, "", `> ${pages.en.blogDescription}`];
  for (const locale of locales) {
    const { blog, text } = pageAt(blogPath(locale));
    if (blog?.kind !== "index") throw new Error(`Missing ${locale} blog index`);
    lines.push(
      "",
      `## ${text.language}`,
      "",
      `- ${link(displayName, text.path)}`,
      `- ${link(text.blog, blogPath(locale))}`,
      `- ${link(text.search, searchPath(locale))}`,
    );
    for (const post of blog.posts) {
      lines.push(`- ${link(post.title, blogPath(locale, post.slug))}`);
    }
  }
  return lines.join("\n") + "\n";
}

function body({ blog, text, locale }: ReturnType<typeof pageAt>) {
  if (!blog) {
    return [
      text.location,
      "",
      text.bio,
      "",
      `- ${link(text.blog, blogPath(locale))}`,
      `- [${text.contact}](${contactUrl})`,
      ...Object.entries(profileLinks).map(([name, url]) => `- [${name}](${url})`),
    ].join("\n");
  }
  if (blog.kind === "search") {
    const sections = blog.tags.map((tag) => {
      const entries = blog.posts
        .filter((post) => post.tags.some((t) => t.id === tag.id))
        .map((post) => `- ${link(post.title, blogPath(locale, post.slug))}`);
      return [`## ${label(tag.name)}`, "", ...entries].join("\n");
    });
    return [link(text.allPosts, blogPath(locale)), ...sections].join("\n\n");
  }
  if (blog.kind === "index") {
    const entries = blog.posts.map(
      (post) =>
        `- ${link(post.title, blogPath(locale, post.slug))} (${post.publishedAt}): ${post.description}`,
    );
    return [text.blogDescription, "", ...entries].join("\n");
  }
  const blocks = blog.blocks.map((block) => {
    if (typeof block === "string") return block;
    const title = block.title ? ` "${block.title.replaceAll(/[\\"]/g, "\\$&")}"` : "";
    return `![${label(block.alt)}](${siteOrigin}${block.src}${title})`;
  });
  if (blog.definitions) blocks.push(blog.definitions);
  return blocks.join("\n\n");
}

// Solid runs this at prerender time and in development. Production serves the files directly.
const markdown: StartMiddleware = ({ request }, next) => {
  const { pathname } = new URL(request.url);
  if (pathname === llmsPath) {
    return new Response(llmsDirectory(), {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  if (!pathname.endsWith(`/${markdownFile}`)) return next();
  const page = pageAt(pathname.slice(0, -markdownFile.length));
  if (page.notFound) return new Response(null, { status: 404 });
  const { name, locale, canonical, post } = page;
  const front = dump(
    {
      title: name,
      author: displayName,
      language: locale,
      canonical,
      description: post?.description,
      publishedAt: post?.publishedAt,
      updatedAt: post?.updatedAt,
      tags: post?.tags.map((tag) => tag.name),
      cover: post?.cover && siteOrigin + post.cover,
    },
    { lineWidth: -1 },
  );
  return new Response(`---\n${front}---\n\n# ${name}\n\n${body(page)}\n`, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
};

export default markdown;
