import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  // GitHub Pages menyajikan situs proyek dari subjalur, misalnya /etika-bantuan-web/.
  base: process.env["VITE_BASE_PATH"] || "/",
  plugins: [
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    tanstackStart({
      // Mode SPA: hanya cangkang HTML yang dibangkitkan saat build, sehingga
      // produksi tidak memerlukan server.
      spa: { enabled: true, prerender: { outputPath: "/index" } },
    }),
    viteReact(),
    tailwindcss(),
  ],
});
