# Krikbuzz Live — Architecture

## System Overview

Krikbuzz Live is a real-time cricket match centre structured as a TypeScript monorepo:

- **`packages/shared`**: Shared Zod schemas and TypeScript contracts (`Match`, `Ball`, `Prediction`, `ChatMessage`, `WsServerMessage`).
- **`apps/server`**: Modular Express + `ws` backend with a pure cricket rules engine, PostgreSQL persistence (`pg`), ball simulator, and in-memory room-based WebSocket hub.
- **`apps/web`**: Mobile-first Next.js 16 (App Router) PWA client with WebSocket live scoreboard, batting/bowling scorecard, over predictions, fan chat, grounded "Ask the match" (with voice input), and offline scorecard caching.

```
[Browser / PWA] <--- HTTPS REST ---> [Express API] ---> [PostgreSQL]
       ^                                   |
       |                                   v (post-commit)
       +--- WebSocket (/ws) <--- [WS Hub / EventPublisher]
```

## Delivery Pipeline & Sequence Consistency

1. The simulator (or admin `POST /api/matches/:id/simulate`) calls `matchService.processDelivery(matchId, outcome)`.
2. Inside a PostgreSQL transaction:
   - `SELECT ... FROM matches WHERE id = $1 FOR UPDATE` locks the match row so concurrent deliveries serialize cleanly.
   - `last_seq` increments strictly monotonically (`nextSeq = last_seq + 1`).
   - Pure `processDelivery(prevState, outcome, nextSeq)` in `apps/server/src/engine/match.engine.ts` computes the next immutable `MatchState` and `ProcessedBall` (handling legal balls vs wides/no-balls, overs, wickets, target chase, and completion).
   - For the always-live `demo` match, when `status === "completed"`, the next delivery resets `state` to innings 1 and increments `cycle` while keeping `seq` strictly monotonically increasing forever.
   - Ball row and updated match state commit atomically.
3. Only **after `COMMIT`** does `eventPublisher.publishBall` fan out `{ type: "ball", seq, ball }` to connected WebSocket clients, and `predictionService.scoreCompletedOver` scores predictions when an over boundary (`legalBalls % 6 === 0`) is crossed.

## How a Reconnecting Fan Gets Missed Balls (Zero Gaps, Zero Duplicates)

When a client connects or reconnects to `ws://host/ws?matchId=<id>&since=<lastSeq>`:

1. **Join & Buffer First:** The server registers the socket in the match room immediately with `replaying = true` and `buffer = []`, *before* querying PostgreSQL. Any live ball published while the DB replay query is in flight is pushed into `client.buffer` instead of being dropped.
2. **Ordered DB Replay:** `replayMissedBalls` queries `balls WHERE match_id = $1 AND seq > $2 ORDER BY seq ASC` and streams every missed ball in sequence order, tracking `lastSent`.
3. **Deduplicated Drain:** Once replay finishes, `replaying` flips to `false` and `client.buffer` is sorted by `seq` and drained, skipping any ball with `seq <= lastSent`.
4. **Result:** The client receives every missed ball in strict order followed seamlessly by live balls, with no missed deliveries and no duplicates.

## Predictions & Server-Authoritative Locking

- **Window:** Before over `N` begins (`legalBalls % 6 === 0`), over `N` is open. As soon as the first legal ball of over `N` is bowled (`legalBalls % 6 > 0`), over `N` is locked (`400 Bad Request`) and over `N + 1` opens.
- **Uniqueness:** Enforced by both service check and PostgreSQL `UNIQUE (user_id, match_id, cycle, innings, over_number)` returning `409 Conflict` on duplicates.
- **Scoring:** Server-side post-commit on over completion (`10` pts exact bucket, `3` pts adjacent bucket, `0` otherwise).

## Grounded "Ask the Match" (No Hallucinated Stats)

`askService.ask` never guesses or invents numbers:

- Every figure (score, wickets, overs, run rate, target, required runs, batter runs/balls/4s/6s/SR, bowler wickets/overs/economy, boundaries, recent balls) is computed directly from PostgreSQL `matches` state and `balls` rows scoped to the current `cycle`.
- Questions outside recorded match data (umpires, weather, pitch, toss, past tournaments, player biographies) hit an explicit refusal stating what data is available.

## What Breaks First at 100,000 Concurrent Fans

1. **Single-process WebSocket fan-out & event loop saturation:** Serializing and writing 100,000 JSON frames sequentially on one Node.js process stalls the event loop and pushes p99 delivery latency past 1 second, while OS file-descriptor limits (`ulimit -n` / ephemeral ports) and TLS termination cap single-node socket count.
   - *Next step:* Terminate TLS/WS at a load balancer / edge gateway, shard across N stateless WS nodes backed by Redis Pub/Sub (or NATS/Kafka), and pre-serialize the JSON frame once per ball instead of calling `JSON.stringify` per client.
2. **Reconnect thundering herd on PostgreSQL:** If 100,000 fans drop and reconnect simultaneously with `?since=<seq>`, 100,000 `SELECT ... FROM balls WHERE seq > $2` queries will exhaust Postgres connection pools (`max: 20`).
   - *Next step:* Cache the last ~250 balls per match in Redis (ring buffer / sorted set) so reconnects replay from memory without hitting Postgres, and place PgBouncer in front of read replicas.
3. **In-memory rate limiter:** `rateLimit.ts` uses a process-local `Map`, which wouldn't share counts across multiple API instances; moving chat rate limits to Redis `INCR` + `EXPIRE` fixes multi-node consistency.
