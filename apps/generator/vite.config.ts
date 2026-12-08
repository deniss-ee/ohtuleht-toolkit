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

// Fonts: every current browser reads .woff2, so the old .woff copies that the font packages list as a fallback are taken
// out of the CSS and out of dist/ (refactor step 1.3, docs/REFACTOR.md). How the fonts look does not change.
const WOFF_FALLBACK = /,\s*url\([^)]*?\.woff\)\s*format\(["']?woff["']?\)/g;
const woff2Only = (): Plugin => ({
  name: "woff2-only",
  apply: "build",
  enforce: "post",
  generateBundle(_, bundle) {
    for (const [name, out] of Object.entries(bundle)) {
      if (out.type === "asset" && name.endsWith(".css")) out.source = String(out.source).replace(WOFF_FALLBACK, "");
    }
    // A .woff that code still asks for stays: the gift card's PDF writer reads .woff files (lib/giftcard.ts).
    const used = Object.values(bundle).map((o) => (o.type === "chunk" ? o.code : String(o.source))).join("\n");
    for (const name of Object.keys(bundle)) if (name.endsWith(".woff") && !used.includes(name.split("/").pop()!)) delete bundle[name];
  },
});

// Relative base so the contents of dist/ work from any folder on a static host.
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss(), dropTestFiles(), woff2Only()],
  // The picture optimiser (jSquash, WebAssembly) breaks in Vite's dependency optimiser.
  optimizeDeps: { exclude: ["@jsquash/jpeg", "@jsquash/oxipng", "@jsquash/resize"] },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
