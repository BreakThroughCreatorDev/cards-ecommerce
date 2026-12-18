// Startup file for hosts that run Node apps through Phusion Passenger, such as cPanel's
// "Setup Node.js App": runs the compiled admin backend (run `npm run build:api` first).
// Passenger supplies the port.
if (process.env.PORT && !process.env.API_PORT) process.env.API_PORT = process.env.PORT;
require("./dist/admin/backend/src/main.js");
