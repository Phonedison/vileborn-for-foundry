import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  base: "/systems/vileborn/",
  publicDir: "public",
  resolve: {
    alias: {
      "@": resolve(__dirname, "src"),
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: true,
    lib: {
      entry: resolve(__dirname, "src/vileborn.ts"),
      name: "Vileborn",
      formats: ["es"],
      fileName: () => "vileborn.mjs",
    },
    rollupOptions: {
      output: {
        assetFileNames: (assetInfo) => {
          if (assetInfo.names?.some((name) => name.endsWith(".css"))) {
            return "vileborn.css";
          }
          return "assets/[name][extname]";
        },
      },
    },
  },
});
