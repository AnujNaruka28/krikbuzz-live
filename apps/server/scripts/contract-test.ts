import assert from "node:assert/strict";
import WebSocket from "ws";

const BASE = process.env.API_URL ?? "http://localhost:4000";
const WS_BASE = BASE.replace(/^http/, "ws");

async function json(path: string, opts: RequestInit = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: {
      "Content-Type": "application/json",
      ...(opts.headers ?? {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

async function run() {
  console.log(`[contract] testing ${BASE}`);

  // 1. Health
  const health = await json("/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.body.status, "ok");
  console.log("  ok: GET /api/health");

  // 2. Auth signup + login + duplicate conflict
  const uniq = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const email = `fan_${uniq}@test.local`;
  const signup = await json("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify({ email, password: "password123", name: "ContractFan" }),
  });
  assert.equal(signup.status, 201);
  assert.ok(signup.body.token);
  assert.equal(signup.body.user.role, "fan");

  const dupSignup = await json("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify({ email, password: "password123", name: "Dup" }),
  });
  assert.equal(dupSignup.status, 409);

  const login = await json("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password: "password123" }),
  });
  assert.equal(login.status, 200);
  const fanToken = login.body.token as string;
  console.log("  ok: auth signup/login/conflict");

  // 3. Role enforcement on simulate
  const simUnauth = await json("/api/matches/demo/simulate", {
    method: "POST",
    body: JSON.stringify({ action: "tick" }),
  });
  assert.equal(simUnauth.status, 401);

  const simFan = await json("/api/matches/demo/simulate", {
    method: "POST",
    headers: { Authorization: `Bearer ${fanToken}` },
    body: JSON.stringify({ action: "tick" }),
  });
  assert.equal(simFan.status, 403);
  console.log("  ok: role enforcement on /simulate (401/403)");

  // 4. Matches, balls, scorecard
  const matches = await json("/api/matches");
  assert.equal(matches.status, 200);
  assert.ok(Array.isArray(matches.body.matches));
  const demo = matches.body.matches.find((m: { id: string }) => m.id === "demo");
  assert.ok(demo, "demo match must exist");

  const balls = await json("/api/matches/demo/balls?since=0");
  assert.equal(balls.status, 200);
  assert.ok(Array.isArray(balls.body.balls));

  const scorecard = await json("/api/matches/demo/scorecard");
  assert.equal(scorecard.status, 200);
  assert.ok(Array.isArray(scorecard.body.innings));
  console.log("  ok: matches, balls replay, scorecard");

  // 5. Anonymous WebSocket replay + live ball check
  const latestSeq = balls.body.balls.length
    ? balls.body.balls[balls.body.balls.length - 1].seq
    : 0;
  const replaySince = Math.max(0, latestSeq - 2);

  await new Promise<void>((resolve, reject) => {
    const ws = new WebSocket(`${WS_BASE}/ws?matchId=demo&since=${replaySince}`);
    const seqs: number[] = [];
    const timeout = setTimeout(() => {
      ws.close();
      if (seqs.length === 0 && latestSeq === 0) {
        resolve(); // no balls yet, connection succeeded
      } else if (seqs.length > 0) {
        resolve();
      } else {
        reject(new Error("Timed out waiting for WS ball replay"));
      }
    }, 4500);

    ws.on("message", (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === "error") {
        clearTimeout(timeout);
        reject(new Error(`WS error: ${msg.message}`));
        return;
      }
      if (msg.type === "ball") {
        assert.ok(Number.isInteger(msg.seq));
        if (seqs.length > 0) {
          assert.ok(msg.seq > seqs[seqs.length - 1], "seq must strictly increase");
        }
        seqs.push(msg.seq);
        if (seqs.length >= Math.min(2, latestSeq - replaySince)) {
          clearTimeout(timeout);
          ws.close();
          resolve();
        }
      }
    });
    ws.on("error", (err) => {
      clearTimeout(timeout);
      reject(err);
    });
  });
  console.log("  ok: anonymous WS /ws?matchId=demo&since=... replay & increasing seq");

  // 6. Predictions locking, duplicate 409, leaderboard
  const mine = await json("/api/matches/demo/predictions/me", {
    headers: { Authorization: `Bearer ${fanToken}` },
  });
  assert.equal(mine.status, 200);
  if (mine.body.openOver !== null) {
    const over = mine.body.openOver as number;
    const innings = mine.body.innings as number;
    const pred1 = await json("/api/matches/demo/predictions", {
      method: "POST",
      headers: { Authorization: `Bearer ${fanToken}` },
      body: JSON.stringify({ innings, over, bucket: "6-10" }),
    });
    assert.equal(pred1.status, 201);

    const predDup = await json("/api/matches/demo/predictions", {
      method: "POST",
      headers: { Authorization: `Bearer ${fanToken}` },
      body: JSON.stringify({ innings, over, bucket: "0-5" }),
    });
    assert.equal(predDup.status, 409);

    if (over < 19) {
      const predFuture = await json("/api/matches/demo/predictions", {
        method: "POST",
        headers: { Authorization: `Bearer ${fanToken}` },
        body: JSON.stringify({ innings, over: over + 1, bucket: "11+" }),
      });
      assert.equal(predFuture.status, 400);
    }
  }
  const lb = await json("/api/matches/demo/leaderboard");
  assert.equal(lb.status, 200);
  assert.ok(Array.isArray(lb.body.leaderboard));
  console.log("  ok: predictions (open/duplicate/future) & leaderboard");

  // 7. Chat moderation (422) and rate limit (429)
  const chatAbuse = await json("/api/matches/demo/chat", {
    method: "POST",
    headers: { Authorization: `Bearer ${fanToken}` },
    body: JSON.stringify({ text: "visit https://spam.example now" }),
  });
  assert.equal(chatAbuse.status, 422);

  let hit429 = false;
  for (let i = 0; i < 6; i++) {
    const c = await json("/api/matches/demo/chat", {
      method: "POST",
      headers: { Authorization: `Bearer ${fanToken}` },
      body: JSON.stringify({ text: `Go India! #${i}` }),
    });
    if (c.status === 429) {
      hit429 = true;
      break;
    }
    assert.equal(c.status, 201);
  }
  assert.ok(hit429, "expected 429 rate limit on 6th chat message within 10s");
  console.log("  ok: chat moderation (422) & rate limit (429)");

  // 8. Ask the match (grounded answer + refusal)
  const askScore = await json("/api/matches/demo/ask", {
    method: "POST",
    headers: { Authorization: `Bearer ${fanToken}` },
    body: JSON.stringify({ question: "What is the current score?" }),
  });
  assert.equal(askScore.status, 200);
  assert.ok(typeof askScore.body.answer === "string" && askScore.body.answer.length > 0);

  const askRefuse = await json("/api/matches/demo/ask", {
    method: "POST",
    headers: { Authorization: `Bearer ${fanToken}` },
    body: JSON.stringify({ question: "What is the weather and umpire name?" }),
  });
  assert.equal(askRefuse.status, 200);
  assert.match(askRefuse.body.answer, /only answer|don't have data/i);
  console.log("  ok: ask endpoint grounded & refusal");

  console.log("\nCONTRACT TESTS PASSED");
}

run().catch((err) => {
  console.error("CONTRACT TEST FAILED:", err);
  process.exit(1);
});
