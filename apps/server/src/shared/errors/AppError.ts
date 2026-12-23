export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public code?: string
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const badRequest = (msg: string) => new AppError(400, msg, "BAD_REQUEST");
export const unauthorized = (msg = "Unauthorized") =>
  new AppError(401, msg, "UNAUTHORIZED");
export const forbidden = (msg = "Forbidden") =>
  new AppError(403, msg, "FORBIDDEN");
export const notFound = (msg = "Not found") =>
  new AppError(404, msg, "NOT_FOUND");
export const conflict = (msg: string) =>
  new AppError(409, msg, "CONFLICT");
export const unprocessable = (msg: string) =>
  new AppError(422, msg, "UNPROCESSABLE");
export const tooManyRequests = (msg = "Too many requests") =>
  new AppError(429, msg, "RATE_LIMITED");
