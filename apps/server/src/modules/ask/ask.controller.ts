import type { Request, Response, NextFunction } from "express";
import { askService } from "./ask.service.js";
import type { AskInput } from "./ask.dto.js";

export const askController = {
  async ask(req: Request, res: Response, next: NextFunction) {
    try {
      const { question } = req.body as AskInput;
      res.json(await askService.ask(req.params.id, question));
    } catch (err) {
      next(err);
    }
  },
};
