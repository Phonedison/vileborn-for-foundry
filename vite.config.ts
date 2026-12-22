import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const fromRoot = (path: string) =>
  fileURLToPath(new URL(path, import.meta.url));

export default defineConfig(({ mode }) => ({
  base: "./",
  publicDir: "public",
  resolve: {
    alias: {
      "@": fromRoot("./src"),
    },
  },
  build: {
    target: "es2022",
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: mode === "development",
    minify: false,
    lib: {
      entry: fromRoot("./src/vileborn.ts"),
      formats: ["es"],
      fileName: () => "vileborn.mjs",
      cssFileName: "vileborn",
    },
  },
}));
