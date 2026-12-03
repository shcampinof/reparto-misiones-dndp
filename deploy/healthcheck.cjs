const fs = require("node:fs");
const tls = Boolean(process.env.HTTPS_KEY_PATH);
const transport = require(tls ? "node:https" : "node:http");
const options = {
  hostname: "127.0.0.1",
  port: Number(process.env.PORT || 7860),
  path: "/api/ready",
  timeout: 4000,
};
if (tls) {
  options.ca = fs.readFileSync(process.env.HTTPS_CERT_PATH);
  options.servername = new URL(process.env.PUBLIC_ORIGIN).hostname;
}
const request = transport.get(options, (response) => {
  response.resume();
  process.exitCode = response.statusCode === 200 ? 0 : 1;
});
request.on("timeout", () => request.destroy());
request.on("error", () => {
  process.exitCode = 1;
});
