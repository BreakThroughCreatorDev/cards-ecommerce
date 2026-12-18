// Startup file for hosts that run Node apps through Phusion Passenger, such as cPanel's
// "Setup Node.js App": serves the built admin portal (run `npm run build:admin` first). Passenger supplies the
// port; locally `npm start` is the usual way.
const { createServer } = require("http");
const next = require("next");

const app = next({ dev: false, dir: __dirname });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const port = Number(process.env.PORT) || 5173;
  createServer((req, res) => handle(req, res)).listen(port, () => console.log(`Admin portal ready on port ${port}`));
});
