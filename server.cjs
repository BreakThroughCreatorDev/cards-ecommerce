// Startup file for hosts that run Node apps through Phusion Passenger, such as cPanel's
// "Setup Node.js App": serves the built shop (run `npm run build` first). Passenger supplies the
// port; locally `npm start` is the usual way.
const { createServer } = require("http");
const next = require("next");

const app = next({ dev: false, dir: __dirname });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const port = Number(process.env.PORT) || 3000;
  createServer((req, res) => handle(req, res)).listen(port, () => console.log(`Shop ready on port ${port}`));
});
