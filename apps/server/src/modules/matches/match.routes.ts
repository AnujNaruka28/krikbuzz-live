import { Router } from "express";
import { matchController } from "./match.controller.js";
import { validateBody } from "../../shared/middleware/validate.js";
import { authenticate, requireRole } from "../../shared/middleware/auth.js";
import { simulateSchema } from "./match.dto.js";

export const matchRouter = Router();

matchRouter.get("/", matchController.list);
matchRouter.get("/:id", matchController.get);
matchRouter.get("/:id/balls", matchController.balls);
matchRouter.post(
  "/:id/simulate",
  authenticate,
  requireRole("admin"),
  validateBody(simulateSchema),
  matchController.simulate
);
