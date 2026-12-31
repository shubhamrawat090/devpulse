import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/*.database.ts"],
    testTimeout: 30000,
    hookTimeout: 30000,
    fileParallelism: false,
  },
});
