import bcrypt from "bcryptjs";
import { authRepository } from "./auth.repository.js";
import { signToken, type AuthUser } from "../../shared/middleware/auth.js";
import { badRequest, unauthorized } from "../../shared/errors/AppError.js";
import type { SignupInput, LoginInput, AuthResponse } from "./auth.dto.js";

function toAuthResponse(user: AuthUser, includeToken = true): AuthResponse {
  return {
    token: includeToken ? signToken(user) : "",
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  };
}

export const authService = {
  async signup(input: SignupInput): Promise<AuthResponse> {
    const existing = await authRepository.findByEmail(input.email);
    if (existing) throw badRequest("Email already registered");

    const passwordHash = await bcrypt.hash(input.password, 10);
    const row = await authRepository.createUser(
      input.name,
      input.email,
      passwordHash
    );

    return toAuthResponse({
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
    });
  },

  async login(input: LoginInput): Promise<AuthResponse> {
    const row = await authRepository.findByEmail(input.email);
    if (!row?.password_hash) throw unauthorized("Invalid credentials");

    const ok = await bcrypt.compare(input.password, row.password_hash);
    if (!ok) throw unauthorized("Invalid credentials");

    return toAuthResponse({
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
    });
  },

  me(user: AuthUser): AuthResponse {
    return toAuthResponse(user, false);
  },
};
