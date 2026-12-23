import type { Request, Response, NextFunction } from "express";
import { predictionService } from "../predictions/prediction.service.js";

export const leaderboardController = {
  async get(req: Request, res: Response, next: NextFunction) {
    try {
      res.json({ leaderboard: await predictionService.leaderboard(req.params.id) });
    } catch (err) {
      next(err);
    }
  },
};
