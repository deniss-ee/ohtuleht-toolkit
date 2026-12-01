import { readdirSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Test files kept in public/ while working (public/__test-*, git-ignored: e.g. the test videos of Video subtitles) are for
// the dev server only: they are taken out of dist/ so they are never published.
const dropTestFiles = (): Plugin => ({
  name: "drop-test-files",
  apply: "build",
  closeBundle() {
    const dist = fileURLToPath(new URL("./dist", import.meta.url));
    for (const f of readdirSync(dist)) if (f.startsWith("__test-")) rmSync(`${dist}/${f}`, { force: true });
  },
});

// Relative base so the contents of dist/ work from any folder on a static host.
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), dropTestFiles()],
  // The picture optimiser (jSquash, WebAssembly) breaks in Vite's dependency optimiser.
  optimizeDeps: { exclude: ["@jsquash/jpeg", "@jsquash/oxipng", "@jsquash/resize"] },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
