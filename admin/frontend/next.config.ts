import path from "path";
import { config as loadEnv } from "dotenv";
import type { NextConfig } from "next";

/*
 * Admin portal UI (admin/frontend): a separate Next.js app. All data comes from the NestJS admin
 * backend (admin/backend, port 4000): browser calls to /api/admin/* and /api/files/* are forwarded there, and
 * server-rendered pages call it directly (src/lib/backend.ts). It reuses shared UI pieces and
 * types from the project's src/ folder but never touches the database itself.
 *
 *   npm run dev:api        → http://localhost:4000/api   (start first)
 *   npm run dev:admin      → http://localhost:5173/admin
 */

// The project root (cards-ecommerce/), two levels above this app.
const STORE_ROOT = path.resolve(__dirname, "..", "..");
process.env.STORE_ROOT ??= STORE_ROOT;

// One set of environment variables for every app: read the root .env.local / .env.
loadEnv({ path: path.join(STORE_ROOT, ".env.local"), quiet: true });
loadEnv({ path: path.join(STORE_ROOT, ".env"), quiet: true });

const API_URL = (process.env.ADMIN_API_URL || "http://localhost:4000").replace(/\/+$/, "");

// Low-resource build for shared hosting (cPanel): see the root next.config.ts.
const buildCpus = Number(process.env.NEXT_BUILD_CPUS) || 0;

// NEXT_OUTPUT_STANDALONE=1: self-contained server for the cPanel build (scripts/package-cpanel.cjs).
// Traced from the project root, because this app uses shared code from ../../src.
const standalone = process.env.NEXT_OUTPUT_STANDALONE === "1";

const nextConfig: NextConfig = {
  ...(standalone ? { output: "standalone" as const, outputFileTracingRoot: STORE_ROOT } : {}),
  experimental: {
    // Allow compiling the shared UI code that lives outside this folder (../../src).
    externalDir: true,
    ...(buildCpus ? { cpus: buildCpus, webpackBuildWorker: false, workerThreads: false } : {}),
  },
  ...(buildCpus ? { typescript: { ignoreBuildErrors: true }, eslint: { ignoreDuringBuilds: true } } : {}),
  async rewrites() {
    return [
      // The NestJS backend: admin API and uploaded files.
      { source: "/api/admin/:path*", destination: `${API_URL}/api/admin/:path*` },
      { source: "/api/files/:path*", destination: `${API_URL}/api/files/:path*` },
      // The shop's photos and logo are copied into public/ by scripts/sync-assets.cjs.
    ];
  },
};

export default nextConfig;
