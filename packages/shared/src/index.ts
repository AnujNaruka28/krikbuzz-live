import { z } from "zod";

// ---------- Auth ----------

export const signupSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(80),
});
export type SignupInput = z.infer<typeof signupSchema>;

export const loginSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(1).max(128),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const authResponseSchema = z.object({
  token: z.string(),
  user: z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    role: z.enum(["fan", "admin"]),
  }),
});
export type AuthResponse = z.infer<typeof authResponseSchema>;

// ---------- Matches / balls ----------

export const matchStatusSchema = z.enum(["scheduled", "live", "completed"]);
export type MatchStatus = z.infer<typeof matchStatusSchema>;

export const ballSchema = z.object({
  id: z.string(),
  matchId: z.string(),
  seq: z.number().int(),
  innings: z.number().int(),
  overNumber: z.number().int(),
  ballNumber: z.number().int(),
  batRuns: z.number().int(),
  extraType: z.enum(["wide", "noball", "bye", "legbye"]).nullable(),
  extraRuns: z.number().int(),
  totalRuns: z.number().int(),
  isLegal: z.boolean(),
  isWicket: z.boolean(),
  batter: z.string().nullable(),
  bowler: z.string().nullable(),
  commentary: z.string().nullable(),
  createdAt: z.string(),
});
export type Ball = z.infer<typeof ballSchema>;

export const matchSchema = z.object({
  id: z.string(),
  teamA: z.string(),
  teamB: z.string(),
  status: matchStatusSchema,
  state: z.record(z.unknown()),
  lastSeq: z.number().int(),
  cycle: z.number().int().optional(),
});
export type Match = z.infer<typeof matchSchema>;

export const ballsQuerySchema = z.object({
  since: z.coerce.number().int().min(0).default(0),
});
export type BallsQuery = z.infer<typeof ballsQuerySchema>;

export const simulateSchema = z.object({
  action: z.enum(["tick", "start", "stop"]).default("tick"),
});
export type SimulateInput = z.infer<typeof simulateSchema>;

// ---------- Predictions ----------

export const predictionBucketSchema = z.enum(["0-5", "6-10", "11+"]);
export type PredictionBucket = z.infer<typeof predictionBucketSchema>;

export const createPredictionSchema = z.object({
  innings: z.number().int().min(1).max(2),
  over: z.number().int().min(0).max(19),
  bucket: predictionBucketSchema,
});
export type CreatePredictionInput = z.infer<typeof createPredictionSchema>;

export const predictionSchema = z.object({
  id: z.string(),
  userId: z.string(),
  matchId: z.string(),
  innings: z.number().int(),
  over: z.number().int(),
  bucket: predictionBucketSchema,
  points: z.number().int(),
  scored: z.boolean(),
});
export type Prediction = z.infer<typeof predictionSchema>;

export const leaderboardEntrySchema = z.object({
  userId: z.string(),
  name: z.string(),
  points: z.number().int(),
  correct: z.number().int(),
  near: z.number().int(),
});
export type LeaderboardEntry = z.infer<typeof leaderboardEntrySchema>;

// ---------- Chat ----------

export const chatMessageSchema = z.object({
  id: z.string(),
  userId: z.string(),
  name: z.string(),
  text: z.string(),
  createdAt: z.string(),
});
export type ChatMessage = z.infer<typeof chatMessageSchema>;

export const createChatMessageSchema = z.object({
  text: z.string().min(1).max(500),
});
export type CreateChatMessageInput = z.infer<typeof createChatMessageSchema>;

// ---------- Ask ----------

export const askSchema = z.object({
  question: z.string().min(1).max(1000),
});
export type AskInput = z.infer<typeof askSchema>;

export const askResponseSchema = z.object({
  answer: z.string(),
});
export type AskResponse = z.infer<typeof askResponseSchema>;

// ---------- WebSocket messages ----------

export const wsBallMessageSchema = z.object({
  type: z.literal("ball"),
  seq: z.number().int(),
  ball: ballSchema,
});
export type WsBallMessage = z.infer<typeof wsBallMessageSchema>;

export const wsChatMessageSchema = z.object({
  type: z.literal("chat"),
  message: chatMessageSchema,
});
export type WsChatMessage = z.infer<typeof wsChatMessageSchema>;

export const inningsSummarySchema = z.object({
  id: z.string(),
  matchId: z.string(),
  cycle: z.number().int(),
  innings: z.number().int(),
  highlights: z.array(z.string()),
  stats: z.record(z.unknown()),
  createdAt: z.string(),
});
export type InningsSummary = z.infer<typeof inningsSummarySchema>;

export const wsCommentaryMessageSchema = z.object({
  type: z.literal("commentary"),
  seq: z.number().int(),
  commentary: z.string(),
});
export type WsCommentaryMessage = z.infer<typeof wsCommentaryMessageSchema>;

export const wsSummaryMessageSchema = z.object({
  type: z.literal("summary"),
  summary: inningsSummarySchema,
});
export type WsSummaryMessage = z.infer<typeof wsSummaryMessageSchema>;

export const wsErrorMessageSchema = z.object({
  type: z.literal("error"),
  message: z.string(),
});
export type WsErrorMessage = z.infer<typeof wsErrorMessageSchema>;

export type WsServerMessage =
  | WsBallMessage
  | WsChatMessage
  | WsCommentaryMessage
  | WsSummaryMessage
  | WsErrorMessage;
