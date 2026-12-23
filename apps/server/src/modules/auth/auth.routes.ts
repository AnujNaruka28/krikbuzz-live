import { Router } from "express";
import { authController } from "./auth.controller.js";
import { validateBody } from "../../shared/middleware/validate.js";
import { authenticate } from "../../shared/middleware/auth.js";
import { signupSchema, loginSchema } from "./auth.dto.js";

export const authRouter = Router();

authRouter.post("/signup", validateBody(signupSchema), authController.signup);
authRouter.post("/login", validateBody(loginSchema), authController.login);
authRouter.get("/me", authenticate, authController.me);
