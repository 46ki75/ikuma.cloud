import { glob, readFile } from "node:fs/promises";
import solid from "@solidjs/vite-plugin";
import { prerender } from "prerender-crawler/vite";
import { defineConfig, normalizePath, type Plugin } from "vite";
import { readBlog } from "./scripts/blog.ts";
import { localeRoots } from "./src/routes.ts";

function blogContent(build?: ReturnType<typeof readBlog>): Plugin {
  return {
    name: "blog-content",
    resolveId(id) {
      if (id === "virtual:blog") return "\0virtual:blog";
    },
    load(id) {
      if (id !== "\0virtual:blog") return;
      // The browser receives only its current page via Solid's hydration data.
      if (this.environment.name !== "ssr") return "export default {}";
      const { pages } = build ?? readBlog();
      return `export default ${JSON.stringify(pages)}`;
    },
    async buildStart() {
      if (!build || this.environment.name !== "client") return;
      for (const [url, path] of build.assets) {
        this.emitFile({ type: "asset", fileName: url.slice(1), source: await readFile(path) });
      }
    },
    configureServer(server) {
      server.watcher.on("all", (_, path) => {
        if (!normalizePath(path).startsWith(`${server.config.root}/content/`)) return;
        const graph = server.environments.ssr.moduleGraph;
        const module = graph.getModuleById("\0virtual:blog");
        if (module) graph.invalidateModule(module);
        server.ws.send({ type: "full-reload" });
      });
    },
  };
}

const staticSite: Plugin = {
  name: "static-site",
  configEnvironment(name) {
    // Keep Solid's build-time renderer outside the publishable directory.
    return {
      build: {
        outDir: name === "client" ? "dist" : "node_modules/.vite/renderer",
        copyPublicDir: name === "client",
      },
    };
  },
  async configurePreviewServer(server) {
    const notFound = await readFile("dist/404.html");
    const directories = new Set<string>();
    for await (const file of glob("**/index.html", { cwd: "dist" })) {
      directories.add(`/${normalizePath(file).slice(0, -"index.html".length)}`);
    }
    server.middlewares.use((request, _response, next) => {
      const path = request.url?.split("?")[0] ?? "/";
      const directory = path.endsWith("/") ? path : `${path}/`;
      if (directories.has(directory)) request.url = `${directory}index.html`;
      next();
    });
    // Only handle misses after Vite has tried the actual static files.
    return () => {
      server.middlewares.use((_request, response) => {
        response.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
        response.end(notFound);
      });
    };
  },
};

export default defineConfig(({ command, isPreview }) => {
  const blog = command === "build" ? readBlog() : undefined;
  return {
    appType: "custom",
    // Elmethis ships JSX, but A2UI's nested CommonJS dependency needs prebundling in dev.
    optimizeDeps: { include: ["@elmethis/solid > @a2ui/web_core > validate-color"] },
    plugins: [
      !isPreview &&
        solid({
          start: { renderMode: "async" },
          ssr: true,
          // Solid skips dependencies when inlining dev CSS unless explicitly included.
          css: { devInline: { include: /node_modules\/@elmethis\/solid\// } },
        }),
      blogContent(blog),
      staticSite,
      prerender({
        mode: "static",
        pages: [
          ...Object.values(localeRoots),
          ...Object.keys(blog?.pages ?? {}),
          { path: "/404", filename: "404.html" },
        ],
        crawlLinks: false,
      }),
    ],
    build: {
      // Keep light-dark() intact so Elmethis can override the OS color scheme.
      cssTarget: ["chrome123", "firefox120", "safari17.5"],
    },
  };
});
