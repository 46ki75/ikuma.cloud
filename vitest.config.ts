import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vitest/config";
import { revision } from "./tests/revision.ts";

const suite = `ikuma.cloud Vitest (${revision})`;

export default defineConfig({
  // Without Solid's transform, V8 skips untested TSX files even with coverage.include.
  plugins: [solid({ ssr: true })],
  test: {
    name: suite,
    include: ["{scripts,src}/**/*.test.{ts,tsx}"],
    restoreMocks: true,
    reporters: [
      "default",
      ["junit", { outputFile: "reports/vitest/junit.xml", suiteName: suite }],
      ["html", { outputDir: "reports/vitest/html", singleFile: true }],
    ],
    coverage: {
      provider: "v8",
      include: ["{scripts,src}/**/*.{ts,tsx}"],
      exclude: ["**/*.d.ts", "**/*.test.{ts,tsx}"],
      reportsDirectory: "reports/coverage",
      reporter: [["text", { skipFull: false }], "html", "lcovonly"],
      reportOnFailure: true,
    },
  },
});
