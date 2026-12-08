import { loadConfig } from "./config.js";
import { createGatewayServer } from "./server.js";

const config = loadConfig();
const server = createGatewayServer(config);

server.listen(config.port, config.host, () => {
  console.log(
    `[workbench-gateway] Listening on http://${config.host}:${config.port} -> upstream=${config.upstreamUrl} mode=${config.authMode}`,
  );
});

const shutdown = () => {
  server.close(() => process.exit(0));
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
