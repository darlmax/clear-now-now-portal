import type { NextConfig } from "next";

// Optional: serve the portal from a sub-folder (e.g. BASE_PATH=/demo) and build a
// self-contained server (STANDALONE=1) for hosts such as cPanel / DirectAdmin "Setup Node.js App".
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || undefined;
const siteHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL || "").host;
  } catch {
    return "";
  }
})();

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
  // Database and mail drivers stay as normal Node packages in the server bundle.
  serverExternalPackages: ["mysql2", "nodemailer"],
  poweredByHeader: false,
  // Security headers on every response (pre-launch report, section 08).
  async headers() {
    const https = (process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "").startsWith("https://");
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self)" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
          ...(https ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
        ],
      },
    ];
  },
  experimental: {
    serverActions: { bodySizeLimit: "12mb", ...(siteHost ? { allowedOrigins: [siteHost] } : {}) },
  },
};

export default nextConfig;
