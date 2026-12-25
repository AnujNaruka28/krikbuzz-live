import type { Request, Response, NextFunction } from "express";
import { predictionService } from "./prediction.service.js";
import type { CreatePredictionInput } from "./prediction.dto.js";

export const predictionController = {
  async submit(req: Request, res: Response, next: NextFunction) {
    try {
      const row = await predictionService.submit(
        req.user!.id,
        req.params.id,
        req.body as CreatePredictionInput
      );
      res.status(201).json(row);
    } catch (err) {
      next(err);
    }
  },

  async mine(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await predictionService.mine(req.user!.id, req.params.id);
      res.json(data);
    } catch (err) {
      next(err);
    }
  },
};
