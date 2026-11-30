import path from "path";
import { config as loadEnv } from "dotenv";
import type { NextConfig } from "next";

/*
 * Admin portal: a separate Next.js app that shares the storefront's code in ../src (models,
 * services, pricing, validation, auth) and its database, uploads and environment.
 *
 *   npm run dev:admin      → http://localhost:5173/admin
 */

// The project root (cards-ecommerce/), one level above this app.
const STORE_ROOT = path.resolve(__dirname, "..");
process.env.STORE_ROOT ??= STORE_ROOT;

// One set of environment variables for both apps: read the root .env.local / .env.
loadEnv({ path: path.join(STORE_ROOT, ".env.local"), quiet: true });
loadEnv({ path: path.join(STORE_ROOT, ".env"), quiet: true });

const nextConfig: NextConfig = {
  serverExternalPackages: ["mongoose"],
  experimental: {
    // Allow compiling the shared code that lives outside this folder (../src).
    externalDir: true,
    serverActions: { bodySizeLimit: "25mb" },
  },
  // Bundled photos and the logo live in the storefront's public/ folder; serve them here too.
  async rewrites() {
    return [
      { source: "/images/:path*", destination: "/store-assets/images/:path*" },
      { source: "/brand/:path*", destination: "/store-assets/brand/:path*" },
    ];
  },
};

export default nextConfig;
