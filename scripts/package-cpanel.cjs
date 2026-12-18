/* Packages the built apps into cpanel-site/, ready to upload to a cPanel (Passenger) host that
 * only runs them, with no `npm install` and no build on the server:
 *
 *   cpanel-site/shop/start.cjs    the shop               (Next.js standalone server)
 *   cpanel-site/admin/start.cjs   the admin portal       (Next.js standalone server)
 *   cpanel-site/api/start.cjs     the admin backend      (NestJS, with only the packages it uses)
 *   cpanel-site/api/scripts/db-migrate.cjs   creates/updates the database tables
 *
 * Each start.cjs loads the first .env.local found in its folder or above (put it in cpanel-site/).
 * Run after: npm run build:api, and with NEXT_OUTPUT_STANDALONE=1: npm run build, npm run build:admin.
 * The GitHub workflow .github/workflows/cpanel-build.yml does all of this and offers the zip.
 */
const fs = require("fs");
const path = require("path");
const { nodeFileTrace } = require("next/dist/compiled/@vercel/nft");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "cpanel-site");

function copy(from, to) {
  if (!fs.existsSync(from)) throw new Error(`Missing ${path.relative(ROOT, from)}: build it first (see the comment at the top).`);
  fs.cpSync(from, to, { recursive: true, dereference: true });
}

/** Environment files must never end up in the upload (Next.js copies them into standalone/). */
function removeEnvFiles(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory() && entry.name !== "node_modules") removeEnvFiles(p);
    else if (entry.isFile() && /^\.env/.test(entry.name)) fs.rmSync(p);
  }
}

const START = (title, target, extra = "") => `// Starts the ${title}. cPanel's "Setup Node.js App" runs this file (or a one-line file that
// requires it). Built by scripts/package-cpanel.cjs; don't edit, it's replaced on every upload.
const fs = require("fs");
const path = require("path");

// Settings: the first .env.local in this folder or above (e.g. /home/USER/site/.env.local).
// Values already set in the environment win.
for (let dir = __dirname, i = 0; i < 4; i++, dir = path.dirname(dir)) {
  const file = path.join(dir, ".env.local");
  if (!fs.existsSync(file)) continue;
  for (const line of fs.readFileSync(file, "utf8").split(/\\r?\\n/)) {
    const m = line.match(/^\\s*(?:export\\s+)?([A-Za-z_][A-Za-z0-9_]*)\\s*=\\s*(.*?)\\s*$/);
    if (!m) continue;
    let value = m[2];
    if (/^(["']).*\\1$/.test(value)) value = value.slice(1, -1);
    else value = value.replace(/\\s+#.*$/, "");
    if (process.env[m[1]] === undefined) process.env[m[1]] = value;
  }
  break;
}
${extra}
require(${JSON.stringify(target)});
`;

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true });

  // ---- shop
  const shop = path.join(OUT, "shop");
  copy(path.join(ROOT, ".next", "standalone"), shop);
  copy(path.join(ROOT, ".next", "static"), path.join(shop, ".next", "static"));
  copy(path.join(ROOT, "public"), path.join(shop, "public"));
  fs.writeFileSync(path.join(shop, "start.cjs"), START("shop", "./server.js"));
  console.log("- shop");

  // ---- admin portal (traced from the project root, so its server is under admin/frontend/)
  const admin = path.join(OUT, "admin");
  const adminApp = path.join(admin, "admin", "frontend");
  copy(path.join(ROOT, "admin", "frontend", ".next", "standalone"), admin);
  copy(path.join(ROOT, "admin", "frontend", ".next", "static"), path.join(adminApp, ".next", "static"));
  copy(path.join(ROOT, "admin", "frontend", "public"), path.join(adminApp, "public"));
  fs.writeFileSync(path.join(admin, "start.cjs"), START("admin portal", "./admin/frontend/server.js"));
  console.log("- admin portal");

  // ---- admin backend + database migrations: only the files they load
  const api = path.join(OUT, "api");
  const entries = [
    path.join(ROOT, "admin", "backend", "dist", "admin", "backend", "src", "main.js"),
    path.join(ROOT, "scripts", "db-migrate.cjs"),
  ];
  for (const e of entries) if (!fs.existsSync(e)) throw new Error(`Missing ${path.relative(ROOT, e)}: run npm run build:api first.`);
  const { fileList } = await nodeFileTrace(entries, { base: ROOT, processCwd: ROOT });
  let files = 0;
  for (const rel of fileList) {
    const from = path.join(ROOT, rel);
    if (!fs.existsSync(from) || fs.statSync(from).isDirectory()) continue;
    fs.mkdirSync(path.dirname(path.join(api, rel)), { recursive: true });
    fs.copyFileSync(from, path.join(api, rel));
    files++;
  }
  copy(path.join(ROOT, "drizzle"), path.join(api, "drizzle"));
  copy(path.join(ROOT, "package.json"), path.join(api, "package.json"));
  fs.writeFileSync(
    path.join(api, "start.cjs"),
    START(
      "admin backend (NestJS)",
      "./admin/backend/dist/admin/backend/src/main.js",
      "\n// Passenger gives the port in PORT; the backend reads API_PORT.\nif (process.env.PORT && !process.env.API_PORT) process.env.API_PORT = process.env.PORT;\n"
    )
  );
  console.log(`- admin backend (${files} files)`);

  for (const dir of [shop, admin, api]) removeEnvFiles(dir);
  fs.writeFileSync(
    path.join(OUT, "README.txt"),
    [
      "printingnear: built apps for cPanel (Setup Node.js App). Nothing to install or build.",
      "",
      "Put .env.local in this folder (next to this file). Then in Setup Node.js App:",
      "  shop   -> start file: shop/start.cjs",
      "  admin  -> start file: admin/start.cjs",
      "  api    -> start file: api/start.cjs",
      "Database tables: node api/scripts/db-migrate.cjs   (run from this folder, after each upload)",
      "",
    ].join("\n")
  );
  console.log(`Done ✔ ${path.relative(ROOT, OUT)}/`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
