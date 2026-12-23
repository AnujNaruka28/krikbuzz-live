import type { Request, Response, NextFunction } from "express";
import { chatService } from "./chat.service.js";
import type { CreateChatMessageInput } from "./chat.dto.js";

export const chatController = {
  async send(req: Request, res: Response, next: NextFunction) {
    try {
      const { text } = req.body as CreateChatMessageInput;
      const message = await chatService.send(
        req.user!.id,
        req.user!.name,
        req.params.id,
        text
      );
      res.status(201).json(message);
    } catch (err) {
      next(err);
    }
  },

  async history(req: Request, res: Response, next: NextFunction) {
    try {
      res.json({ messages: await chatService.history(req.params.id) });
    } catch (err) {
      next(err);
    }
  },
};
