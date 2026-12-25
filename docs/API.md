# API Contract

Base URL: `http://localhost:4000` (dev). All JSON. Errors: `{error, code}`.

## Health

`GET /api/health` → `{"status":"ok"}`

## Auth

`POST /api/auth/signup` `{email, password, name}` → `201 {token, user}` (409 if email exists)
`POST /api/auth/login` `{email, password}` → `200 {token, user}`
`GET /api/auth/me` (Bearer) → `{token:"", user}`

`user.role` is `fan` | `admin`. Roles enforced server-side.

## Matches

`GET /api/matches` → `{matches: [...]}`
`GET /api/matches/:id` → match incl. `state` (JSONB match state) and `cycle`
`GET /api/matches/:id/balls?since=<seq>` → `{balls: [...]}` every ball with `seq > since`, ascending
`GET /api/matches/:id/scorecard` → `{matchId, cycle, currentInnings, innings: [{team, bowlTeam, runs, wickets, overs, runRate, fours, sixes, extras, batters, bowlers}]}`

Ball shape: `{id, matchId, seq, innings, overNumber, ballNumber, batRuns, extraType, extraRuns, totalRuns, isLegal, isWicket, batter, bowler, commentary, createdAt}`

`POST /api/matches/:id/simulate` (admin) `{action: "tick"|"start"|"stop"}`

## WebSocket

`ws://host/ws?matchId=<id>&since=<seq>` (optional `&token=<jwt>`)

- Server replays all balls `seq > since` in order, buffering live events during replay, then drains the buffer deduped by `seq`.
- Live message: `{"type":"ball","seq":N,"ball":{...}}`
- Chat message: `{"type":"chat","message":{...}}`
- Error: `{"type":"error","message":"..."}` then close.

## Predictions

`POST /api/matches/:id/predictions` (auth) `{innings, over, bucket}` — bucket `0-5`|`6-10`|`11+`.
Only the next upcoming over is predictable; 409 on duplicate; 400 if over already started or too far ahead.
`GET /api/matches/:id/predictions/me` (auth) → `{innings, openOver, predictions: [...]}`

`GET /api/matches/:id/leaderboard` → `{leaderboard: [{userId, name, points, correct, near}]}`
Scoring: exact bucket 10 pts, adjacent 3 pts — computed server-side when an over completes.

## Chat

`POST /api/matches/:id/chat` (auth) `{text}` — rate limit 5/10s/user/match (429), moderation blocks → 422.
`GET /api/matches/:id/chat` → `{messages: [...]}` (last 50 approved)

## Ask

`POST /api/matches/:id/ask` (auth) `{question}` → `{answer}`
Answers are computed deterministically from stored match state and ball rows; unsupported questions get a refusal.
