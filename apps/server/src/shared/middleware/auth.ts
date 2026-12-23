import jwt from "jsonwebtoken";
import type { Request, Response, NextFunction } from "express";
import { env } from "../../config/env.js";
import { unauthorized, forbidden } from "../errors/AppError.js";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "fan" | "admin";
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signToken(user: AuthUser): string {
  return jwt.sign(
    { sub: user.id, name: user.name, email: user.email, role: user.role },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN } as jwt.SignOptions
  );
}

export function verifyToken(token: string): AuthUser {
  const payload = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload;
  return {
    id: payload.sub as string,
    name: payload.name as string,
    email: payload.email as string,
    role: payload.role as "fan" | "admin",
  };
}

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    next(unauthorized("Missing bearer token"));
    return;
  }
  try {
    req.user = verifyToken(header.slice(7));
    next();
  } catch {
    next(unauthorized("Invalid or expired token"));
  }
}

export function requireRole(role: "fan" | "admin") {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (req.user?.role !== role) {
      next(forbidden(`Requires ${role} role`));
      return;
    }
    next();
  };
}
