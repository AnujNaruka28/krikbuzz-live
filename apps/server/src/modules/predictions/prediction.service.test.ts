import { describe, it, expect } from "vitest";
import {
  bucketForRuns,
  pointsForPrediction,
  getPredictableOver,
} from "./prediction.service.js";
import { initialMatchState } from "../../engine/match.types.js";

describe("bucketForRuns", () => {
  it("maps run totals into the 3 contract buckets", () => {
    expect(bucketForRuns(0)).toBe("0-5");
    expect(bucketForRuns(5)).toBe("0-5");
    expect(bucketForRuns(6)).toBe("6-10");
    expect(bucketForRuns(10)).toBe("6-10");
    expect(bucketForRuns(11)).toBe("11+");
    expect(bucketForRuns(24)).toBe("11+");
  });
});

describe("pointsForPrediction", () => {
  it("awards 10 for exact match, 3 for adjacent, 0 for far miss", () => {
    expect(pointsForPrediction("0-5", 3)).toBe(10);
    expect(pointsForPrediction("0-5", 8)).toBe(3);
    expect(pointsForPrediction("0-5", 15)).toBe(0);

    expect(pointsForPrediction("6-10", 7)).toBe(10);
    expect(pointsForPrediction("6-10", 2)).toBe(3);
    expect(pointsForPrediction("6-10", 14)).toBe(3);

    expect(pointsForPrediction("11+", 12)).toBe(10);
    expect(pointsForPrediction("11+", 9)).toBe(3);
    expect(pointsForPrediction("11+", 1)).toBe(0);
  });
});

describe("getPredictableOver", () => {
  it("opens over 0 before the first ball is bowled", () => {
    const s = initialMatchState("India", "Australia");
    expect(getPredictableOver(s)).toBe(0);
  });

  it("locks over 0 and opens over 1 as soon as over 0 starts", () => {
    const s = initialMatchState("India", "Australia");
    s.innings[0].legalBalls = 1;
    expect(getPredictableOver(s)).toBe(1);
    s.innings[0].legalBalls = 5;
    expect(getPredictableOver(s)).toBe(1);
  });

  it("opens over 1 cleanly at exact over boundary (1.0 overs)", () => {
    const s = initialMatchState("India", "Australia");
    s.innings[0].legalBalls = 6;
    expect(getPredictableOver(s)).toBe(1);
  });

  it("returns null once the final over (over 19) has started or match completed", () => {
    const s = initialMatchState("India", "Australia");
    s.innings[0].legalBalls = 19 * 6 + 1;
    expect(getPredictableOver(s)).toBeNull();

    s.innings[0].legalBalls = 6;
    s.status = "completed";
    expect(getPredictableOver(s)).toBeNull();
  });
});
