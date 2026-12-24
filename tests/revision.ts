import { spawnSync } from "node:child_process";

// Source archives can run the same checks without a Git checkout.
export const revision =
  spawnSync("git", ["describe", "--always", "--dirty"], { encoding: "utf8" }).stdout?.trim() ||
  "unversioned";
