import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const src = path.resolve(import.meta.dirname, "../src");
const shim = (f: string) => path.resolve(import.meta.dirname, "src/shims", f);

// The real portal source (../src) is reused as-is. Only its server pieces are swapped for
// browser versions below, so every page and flow runs from static files.
// Files of the real portal that only run on a server, and their browser versions.
const SWAP: Record<string, string> = {
  "lib/db.ts": "db.ts",
  "lib/auth.ts": "auth.ts",
  "lib/config.ts": "config.ts",
  "lib/storage.ts": "storage.ts",
  "lib/notify.ts": "notify.ts",
  "lib/password.ts": "password.ts",
  "lib/links.ts": "links.ts",
  "lib/paystack.ts": "empty.ts",
  "lib/supabase-server.ts": "empty.ts",
};

export default defineConfig({
  base: "./",
  plugins: [
    {
      name: "swap-server-files",
      enforce: "pre",
      async resolveId(id, importer, opts) {
        if (!importer || !id.startsWith(".")) return null;
        const r = await this.resolve(id, importer, { ...opts, skipSelf: true });
        if (!r) return null;
        const rel = path.relative(src, r.id).replace(/\\/g, "/");
        return SWAP[rel] ? shim(SWAP[rel]) : null;
      },
    },
    react(),
    tailwindcss(),
  ],
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: [
      { find: /^server-only$/, replacement: shim("empty.ts") },
      { find: /^@supabase\/ssr$/, replacement: shim("empty.ts") },
      { find: /^next\/link$/, replacement: shim("next-link.tsx") },
      { find: /^next\/navigation$/, replacement: shim("router.tsx") },
      { find: /^next\/cache$/, replacement: shim("router.tsx") },
      { find: /^@\/lib\/db$/, replacement: shim("db.ts") },
      { find: /^@\/lib\/auth$/, replacement: shim("auth.ts") },
      { find: /^@\/lib\/config$/, replacement: shim("config.ts") },
      { find: /^@\/lib\/storage$/, replacement: shim("storage.ts") },
      { find: /^@\/lib\/notify$/, replacement: shim("notify.ts") },
      { find: /^@\/lib\/password$/, replacement: shim("password.ts") },
      { find: /^@\/lib\/links$/, replacement: shim("links.ts") },
      { find: /^@\/lib\/paystack$/, replacement: shim("empty.ts") },
      { find: /^@\/app\/actions\/shipment$/, replacement: shim("actions-shipment.ts") },
      { find: /^@\//, replacement: src + "/" },
    ],
  },
  build: { outDir: "dist", assetsDir: "assets", chunkSizeWarningLimit: 2000 },
});
