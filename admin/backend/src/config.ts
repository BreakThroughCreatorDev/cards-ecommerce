import fs from "fs";
import path from "path";
import { config as loadEnv } from "dotenv";

/**
 * cards-ecommerce/: the nearest parent folder holding both package.json and admin/. Found by
 * walking up, so it works from the TypeScript sources and from the compiled dist/ output.
 */
function findProjectRoot(start: string) {
  let dir = start;
  for (let i = 0; i < 8; i++) {
    if (fs.existsSync(path.join(dir, "package.json")) && fs.existsSync(path.join(dir, "admin"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return path.resolve(start, "..", "..", "..");
}
export const PROJECT_ROOT = findProjectRoot(__dirname);

// One set of environment variables for every app in the project.
loadEnv({ path: path.join(PROJECT_ROOT, ".env.local"), quiet: true });
loadEnv({ path: path.join(PROJECT_ROOT, ".env"), quiet: true });
// Uploads are resolved from the project root (see src/lib/uploads.ts).
process.env.STORE_ROOT ??= PROJECT_ROOT;

export const PORT = Number(process.env.API_PORT || process.env.PORT) || 4000;

/** Browser origins allowed to make state-changing requests (CSRF defence). */
export const ALLOWED_ORIGINS = new Set(
  [process.env.NEXT_PUBLIC_ADMIN_URL || "http://localhost:5173", `http://localhost:${PORT}`]
    .map((u) => {
      try {
        return new URL(u).origin;
      } catch {
        return "";
      }
    })
    .filter(Boolean)
);
