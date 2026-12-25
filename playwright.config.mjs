import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/browser",
  snapshotPathTemplate: "{testDir}/shots/{arg}{ext}",
  // `npm run shots` writes the screenshots.
  updateSnapshots: "none",
  reporter: "list",
  use: { browserName: "firefox" },
  // Each pixel counts, so that a small change of a color fails a test.
  expect: { toHaveScreenshot: { threshold: 0, maxDiffPixels: 0 } },
});
