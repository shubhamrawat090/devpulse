import { defineConfig, globalIgnores } from "eslint/config";
import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";

export default defineConfig([
  ...next,
  ...ts,
  {
    files: ["src/modules/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: ["next", "next/*", "react", "react/*", "@prisma/*", "pg",
          "@/app/**", "@/server/**", "**/server/**", "**/app/**"],
      }],
    },
  },
  globalIgnores([".next/**", "coverage/**", "next-env.d.ts"]),
]);
