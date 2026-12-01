// Vercel Function: the whole NestJS admin backend. Built by `npm run build` (tsc → dist/), and
// every request is routed here by vercel.json.
module.exports = require("../dist/admin/backend/src/serverless.js").default;
