# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js 16 + TypeScript + Tailwind CSS, Express + TypeScript backend, PostgreSQL, native WebSocket (ws)

## Users

Cricket fans watching a live match on their phone. They need real-time scores (under 1 second), ball-by-ball updates, and engagement (predictions, chat, AI Q&A) to stay connected with the match when they can't watch video.

## Product Purpose

A real-time cricket match centre where fans follow live matches, predict runs, chat with other fans, and ask questions about the match using AI. The demo match runs automatically so fans always have something to follow.

## Positioning

Real-time sub-second WebSocket updates combined with AI commentary and grounded Q&A — score apps have data, but Krikbuzz Live keeps fans engaged with the match while delivering data instantly.

## Operating Context

Mobile-first web app. Fans open it during a live match, keep it in the background, and return when they need an update. The simulator ensures a demo match is always live for testing and showcase.

## Capabilities and Constraints

- Live scoring: every delivery stored with sequence number, scoreboard with runs/wickets/overs/run rate
- Realtime: WebSocket fan-out within 1 second, reconnection with sequence-based replay
- Predictions: fans predict runs in the next over (0-5, 6-10, 11+), locked when over starts, scored automatically (exact 10 pts, adjacent 3 pts)
- Leaderboard: ranked by prediction points
- Fan chat: real-time per match, rate limit 5 msgs/10s, AI moderation blocks abuse
- AI: one-line commentary per ball (non-blocking), Ask-the-match answers questions from stored data only (no hallucinations)
- Admin-only simulator control
- Real-time contract must be preserved: WebSocket at `/ws?matchId&since&token`, sequence-based replay, latency under 1s

## Brand Commitments

Name: Krikbuzz Live. Dark theme. Mobile-first bottom navigation. Green accent for live/positive actions.

## Evidence on Hand

Demo match with India vs Australia, running automatically with ball simulator. API contracts in docs/API.md. Match engine unit tests (11 tests passing). WebSocket replay verified.

## Product Principles

1. Sub-second real-time first — the score updates before the TV broadcast.
2. Grounded AI — commentary and answers come from match data only; no invented stats.
3. Fan engagement — predictions, chat, and Q&A keep fans connected without compromising score accuracy.

## Accessibility & Inclusion

Mobile-first design, keyboard and screen-reader basics required (from original brief). High-contrast dark theme implemented.
