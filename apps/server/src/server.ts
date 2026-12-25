import { createServer } from "node:http";
import { env } from "./config/env.js";
import { createApp } from "./app.js";
import { attachWebSocketServer } from "./modules/realtime/socket.server.js";
import { matchService } from "./modules/matches/match.service.js";
import { simulator } from "./simulator/simulator.service.js";
import { aiService } from "./modules/ai/ai.service.js";
import { pool } from "./infrastructure/db/pool.js";

async function main() {
  const app = createApp();
  const httpServer = createServer(app);
  attachWebSocketServer(httpServer);

  // Ensure the always-live demo match exists, then start the simulator.
  await matchService.ensureDemoMatch();
  await simulator.start();

  httpServer.listen(env.PORT, () => {
    console.log(`[krikbuzz] server listening on http://localhost:${env.PORT}`);
    console.log(`[krikbuzz] websocket at ws://localhost:${env.PORT}/ws`);
    console.log(
      `[krikbuzz] AI provider: ${aiService.configuredProvider ?? "deterministic fallback (no API key set)"}`
    );
  });

  const shutdown = async () => {
    simulator.stop();
    httpServer.close();
    await pool.end();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("[krikbuzz] fatal:", err);
  process.exit(1);
});
