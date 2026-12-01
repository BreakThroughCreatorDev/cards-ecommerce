// Starts the NestJS admin backend straight from TypeScript.
//   npm run dev:api     → restarts on file changes (node --watch)
//   npm run start:api   → plain start
// ts-node compiles on the fly (decorator metadata included, which Nest's dependency injection
// needs); tsconfig-paths resolves the shared "@/..." imports to the project's src/ folder.
const path = require("path");

process.env.TS_NODE_PROJECT = path.join(__dirname, "tsconfig.json");
require("ts-node").register({ project: process.env.TS_NODE_PROJECT, transpileOnly: true });

const tsConfigPaths = require("tsconfig-paths");
tsConfigPaths.register({ baseUrl: __dirname, paths: { "@/*": ["../../src/*"] } });

require("./src/main.ts");
