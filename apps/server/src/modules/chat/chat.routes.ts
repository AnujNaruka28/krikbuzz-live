import { Router } from "express";
import { chatController } from "./chat.controller.js";
import { validateBody } from "../../shared/middleware/validate.js";
import { authenticate } from "../../shared/middleware/auth.js";
import { createChatMessageSchema } from "./chat.dto.js";

export const chatRouter = Router();

chatRouter.post(
  "/:id/chat",
  authenticate,
  validateBody(createChatMessageSchema),
  chatController.send
);
chatRouter.get("/:id/chat", chatController.history);
