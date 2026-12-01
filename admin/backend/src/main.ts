import { Logger } from "@nestjs/common";
import { PORT } from "./config";
import { createApp } from "./app";

// Runs the admin backend as a normal server: npm run dev:api / npm run start:api.
createApp()
  .then(async ({ app }) => {
    await app.listen(PORT);
    new Logger("Bootstrap").log(`Admin API ready on http://localhost:${PORT}/api`);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
