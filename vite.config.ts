import { readFile } from "node:fs/promises";
import solid from "@solidjs/vite-plugin";
import { prerender } from "prerender-crawler/vite";
import { defineConfig, type Plugin } from "vite";

const directories = ["/", "/ja/"];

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
    server.middlewares.use((request, _response, next) => {
      const path = request.url?.split("?")[0];
      const directory = directories.find((dir) => dir === path || dir === `${path}/`);
      if (directory) request.url = `${directory}index.html`;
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

export default defineConfig(({ isPreview }) => ({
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
    staticSite,
    prerender({
      mode: "static",
      pages: [...directories, { path: "/404", filename: "404.html" }],
      crawlLinks: false,
    }),
  ],
  build: {
    // Keep light-dark() intact so Elmethis can override the OS color scheme.
    cssTarget: ["chrome123", "firefox120", "safari17.5"],
  },
}));
