import type { NextConfig } from "next";

// Optional: serve the portal from a sub-folder (e.g. BASE_PATH=/demo) and build a
// self-contained server (STANDALONE=1) for hosts such as cPanel / DirectAdmin "Setup Node.js App".
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || undefined;

const nextConfig: NextConfig = {
  basePath,
  output: process.env.STANDALONE ? "standalone" : undefined,
  // The portal is almost entirely per-user, so every page renders at request time.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    serverActions: { bodySizeLimit: "10mb" },
  },
};

export default nextConfig;
