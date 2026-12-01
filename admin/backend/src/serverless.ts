import type { IncomingMessage, ServerResponse } from "http";
import { createApp } from "./app";

// Vercel Function entry (see admin/backend/api/index.js). The Nest app is created once per
// function instance and reused for every request that instance handles.
let ready: Promise<(req: IncomingMessage, res: ServerResponse) => void> | null = null;

function getHandler() {
  ready ??= createApp().then(async ({ app, server }) => {
    await app.init();
    return server as unknown as (req: IncomingMessage, res: ServerResponse) => void;
  });
  ready.catch(() => (ready = null)); // retry on the next request if start-up failed
  return ready;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const server = await getHandler();
  server(req, res);
}
