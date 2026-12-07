import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  // every test works on the same database: one at a time, in order
  workers: 1,
  fullyParallel: false,
  reporter: "list",
  // kept inside the container: nothing is written into the mounted source
  outputDir: "/tmp/playwright-results",
  use: {
    // the frontend-e2e service of compose.yaml
    baseURL: "http://localhost:5174",
  },
});
