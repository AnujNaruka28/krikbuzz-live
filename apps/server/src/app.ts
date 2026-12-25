import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { errorHandler } from "./shared/middleware/errorHandler.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { matchRouter } from "./modules/matches/match.routes.js";
import { predictionRouter } from "./modules/predictions/prediction.routes.js";
import { leaderboardRouter } from "./modules/leaderboard/leaderboard.routes.js";
import { chatRouter } from "./modules/chat/chat.routes.js";
import { askRouter } from "./modules/ask/ask.routes.js";

function parseOrigins(raw: string): string[] | true {
  const list = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (list.includes("*")) return true;
  return list;
}

export function createApp() {
  const app = express();

  app.use(cors({ origin: parseOrigins(env.CORS_ORIGIN) }));
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/auth", authRouter);
  app.use("/api/matches", matchRouter);
  app.use("/api/matches", predictionRouter);
  app.use("/api/matches", leaderboardRouter);
  app.use("/api/matches", chatRouter);
  app.use("/api/matches", askRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found", code: "NOT_FOUND" });
  });

  app.use(errorHandler);

  return app;
}
