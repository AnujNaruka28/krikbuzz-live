import { Router } from "express";
import { askController } from "./ask.controller.js";
import { validateBody } from "../../shared/middleware/validate.js";
import { authenticate } from "../../shared/middleware/auth.js";
import { askSchema } from "./ask.dto.js";

export const askRouter = Router();

askRouter.post(
  "/:id/ask",
  authenticate,
  validateBody(askSchema),
  askController.ask
);
