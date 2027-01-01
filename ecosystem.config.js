// PM2 process definition. On the server: pm2 start ecosystem.config.js && pm2 save
// Keep this a single fork-mode process: the login rate limiter (lib/rateLimit.ts) is in memory.
module.exports = {
  apps: [
    {
      name: "astro",
      script: "node_modules/.bin/next",
      args: "start -p 3003 -H 127.0.0.1", // only nginx should reach it
      cwd: __dirname,
      env: { NODE_ENV: "production", PORT: "3003" },
    },
  ],
};
