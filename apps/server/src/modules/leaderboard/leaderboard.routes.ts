import { Router } from "express";
import { leaderboardController } from "./leaderboard.controller.js";

export const leaderboardRouter = Router();

leaderboardRouter.get("/:id/leaderboard", leaderboardController.get);
