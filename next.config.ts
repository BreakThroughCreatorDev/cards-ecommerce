import path from "path";
import type { NextConfig } from "next";

// Shared hosting (cPanel) limits how many processes an account may run. `NEXT_BUILD_CPUS=1 npm run
// build` builds with one worker, in one process, and skips the type check and lint (run
// `npm run typecheck` before deploying instead).
const buildCpus = Number(process.env.NEXT_BUILD_CPUS) || 0;

// NEXT_OUTPUT_STANDALONE=1: a self-contained server with only the files it needs, for hosting
// without installing packages (the cPanel build, see scripts/package-cpanel.cjs).
const standalone = process.env.NEXT_OUTPUT_STANDALONE === "1";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pg"],
  ...(standalone ? { output: "standalone" as const, outputFileTracingRoot: path.resolve(__dirname) } : {}),
  experimental: {
    serverActions: { bodySizeLimit: "25mb" },
    ...(buildCpus ? { cpus: buildCpus, webpackBuildWorker: false, workerThreads: false } : {}),
  },
  ...(buildCpus ? { typescript: { ignoreBuildErrors: true }, eslint: { ignoreDuringBuilds: true } } : {}),
};

export default nextConfig;
