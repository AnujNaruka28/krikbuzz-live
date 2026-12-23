import { Router } from "express";
import { predictionController } from "./prediction.controller.js";
import { validateBody } from "../../shared/middleware/validate.js";
import { authenticate } from "../../shared/middleware/auth.js";
import { createPredictionSchema } from "./prediction.dto.js";

export const predictionRouter = Router();

predictionRouter.post(
  "/:id/predictions",
  authenticate,
  validateBody(createPredictionSchema),
  predictionController.submit
);
