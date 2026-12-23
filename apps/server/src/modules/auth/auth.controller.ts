import type { Request, Response, NextFunction } from "express";
import { authService } from "./auth.service.js";
import type { SignupInput, LoginInput } from "./auth.dto.js";

export const authController = {
  async signup(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.signup(req.body as SignupInput);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  },

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.login(req.body as LoginInput);
      res.json(result);
    } catch (err) {
      next(err);
    }
  },

  me(req: Request, res: Response) {
    res.json(authService.me(req.user!));
  },
};
