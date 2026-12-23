import { describe, it, expect } from "vitest";
import { processDelivery, initialMatchState } from "../engine/match.types.js";
import { processDelivery as engine } from "../engine/match.engine.js";
import { oversToBowled, runRate } from "../engine/match.types.js";

const outcome = (batRuns = 0, extra: "wide" | "noball" | "bye" | "legbye" | null = null, extraRuns = 0, isWicket = false) => ({
  batRuns,
  extraType: extra,
  extraRuns,
  isWicket,
});

describe("oversToBowled / runRate", () => {
  it("formats overs correctly", () => {
    expect(oversToBowled(0)).toBe("0.0");
    expect(oversToBowled(5)).toBe("0.5");
    expect(oversToBowled(6)).toBe("1.0");
    expect(oversToBowled(13)).toBe("2.1");
  });
  it("computes run rate", () => {
    expect(runRate(0, 0)).toBe(0);
    expect(runRate(30, 60)).toBe(3);
  });
});

describe("processDelivery", () => {
  it("counts a legal delivery and runs", () => {
    let s = initialMatchState("A", "B");
    const r = engine(s, outcome(4), 1);
    expect(r.ball.isLegal).toBe(true);
    expect(r.ball.totalRuns).toBe(4);
    expect(r.state.innings[0].legalBalls).toBe(1);
    expect(r.state.innings[0].runs).toBe(4);
    expect(r.ball.overNumber).toBe(0);
    expect(r.ball.ballNumber).toBe(1);
    // input state untouched
    expect(s.innings[0].legalBalls).toBe(0);
  });

  it("wide does not count as a legal ball", () => {
    let s = initialMatchState("A", "B");
    const r = engine(s, outcome(0, "wide", 1), 1);
    expect(r.ball.isLegal).toBe(false);
    expect(r.state.innings[0].legalBalls).toBe(0);
    expect(r.state.innings[0].runs).toBe(1);
    expect(r.ball.overNumber).toBe(0);
    expect(r.ball.ballNumber).toBe(1);
  });

  it("no-ball runs count, ball doesn't", () => {
    const s = initialMatchState("A", "B");
    const r = engine(s, outcome(1, "noball", 1), 1);
    expect(r.ball.isLegal).toBe(false);
    expect(r.state.innings[0].runs).toBe(2);
    expect(r.state.innings[0].legalBalls).toBe(0);
  });

  it("bye/legbye are legal", () => {
    const s = initialMatchState("A", "B");
    const r = engine(s, outcome(0, "bye", 2), 1);
    expect(r.ball.isLegal).toBe(true);
    expect(r.state.innings[0].legalBalls).toBe(1);
    expect(r.state.innings[0].runs).toBe(2);
  });

  it("wicket increments", () => {
    const s = initialMatchState("A", "B");
    const r = engine(s, outcome(0, null, 0, true), 1);
    expect(r.state.innings[0].wickets).toBe(1);
  });

  it("completes over after 6 legal balls", () => {
    let s = initialMatchState("A", "B");
    for (let i = 0; i < 6; i++) {
      s = engine(s, outcome(1), i + 1).state;
    }
    expect(s.innings[0].legalBalls).toBe(6);
    const r = engine(s, outcome(1), 7);
    expect(r.ball.overNumber).toBe(1);
    expect(r.ball.ballNumber).toBe(1);
  });

  it("innings 1 ends at 20 overs and sets target", () => {
    let s = initialMatchState("A", "B");
    for (let i = 0; i < 120; i++) {
      s = engine(s, outcome(1), i + 1).state;
    }
    expect(s.currentInnings).toBe(2);
    expect(s.target).toBe(s.innings[0].runs + 1);
  });

  it("innings 2 ends when target reached", () => {
    let s = initialMatchState("A", "B");
    for (let i = 0; i < 120; i++) s = engine(s, outcome(0), i + 1).state;
    expect(s.target).toBe(1);
    s = engine(s, outcome(1), 121).state; // 1 run = target
    expect(s.status).toBe("completed");
    expect(s.result).toContain("won");
  });

  it("handles tie", () => {
    let s = initialMatchState("A", "B");
    for (let i = 0; i < 120; i++) s = engine(s, outcome(0), i + 1).state;
    for (let i = 0; i < 120; i++) s = engine(s, outcome(0), 121 + i).state;
    expect(s.status).toBe("completed");
    expect(s.result).toBe("Match tied");
  });
});
