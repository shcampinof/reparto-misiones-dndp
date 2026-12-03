const path = require("node:path");

const root = path.resolve(__dirname, "../..");

module.exports = {
  apps: [
    {
      name: "sigip-dp",
      cwd: path.join(root, "backend"),
      script: "src/server.js",
      interpreter: process.execPath,
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      restart_delay: 2000,
      min_uptime: "10s",
      max_restarts: 10,
      kill_timeout: 10000,
      watch: false,
      env: {
        // Ports, authentication and Oracle come from the same private file.
        SIGIP_ENV_FILE: process.env.SIGIP_ENV_FILE || path.join(root, ".env"),
      },
    },
  ],
};
