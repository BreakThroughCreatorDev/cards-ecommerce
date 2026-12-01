// Copies the storefront's bundled photos and logo (public/images, public/brand) into this app's
// public/ folder, so the admin UI can show them in previews. Runs before dev and build; the copied
// folders are git-ignored.
const fs = require("fs");
const path = require("path");

const from = path.resolve(__dirname, "..", "..", "..", "public");
const to = path.resolve(__dirname, "..", "public");
for (const dir of ["images", "brand"]) {
  fs.rmSync(path.join(to, dir), { recursive: true, force: true });
  fs.cpSync(path.join(from, dir), path.join(to, dir), { recursive: true });
}
console.log("Synced shop images and logo into admin/frontend/public");
