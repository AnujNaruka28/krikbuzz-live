import type { DeliveryOutcome } from "../engine/match.types.js";

// Weighted outcome tables — tuned to feel like a real T20.
const LEGAL_OUTCOMES: Array<[number, DeliveryOutcome]> = [
  [30, { batRuns: 0, extraType: null, extraRuns: 0, isWicket: false }],
  [18, { batRuns: 1, extraType: null, extraRuns: 0, isWicket: false }],
  [10, { batRuns: 2, extraType: null, extraRuns: 0, isWicket: false }],
  [4, { batRuns: 3, extraType: null, extraRuns: 0, isWicket: false }],
  [12, { batRuns: 4, extraType: null, extraRuns: 0, isWicket: false }],
  [6, { batRuns: 6, extraType: null, extraRuns: 0, isWicket: false }],
  [4, { batRuns: 0, extraType: null, extraRuns: 0, isWicket: true }],
  [2, { batRuns: 1, extraType: null, extraRuns: 0, isWicket: true }],
  [1, { batRuns: 4, extraType: null, extraRuns: 0, isWicket: true }],
  [1, { batRuns: 0, extraType: "bye", extraRuns: 1, isWicket: false }],
  [1, { batRuns: 0, extraType: "legbye", extraRuns: 2, isWicket: false }],
];

const EXTRA_OUTCOMES: Array<[number, DeliveryOutcome]> = [
  [3, { batRuns: 0, extraType: "wide", extraRuns: 1, isWicket: false }],
  [1, { batRuns: 0, extraType: "wide", extraRuns: 4, isWicket: false }],
  [2, { batRuns: 0, extraType: "noball", extraRuns: 1, isWicket: false }],
  [1, { batRuns: 1, extraType: "noball", extraRuns: 1, isWicket: false }],
  [1, { batRuns: 6, extraType: "noball", extraRuns: 6, isWicket: false }],
];

const BATTERS = [
  "V. Kohli", "R. Sharma", "S. Gill", "H. Pandya", "I. Sharma",
  "K. Yadav", "S. Iyer", "R. Jadeja", "D. Padikkal", "A. Markram",
];
const BOWLERS = [
  "P. Cummins", "M. Starc", "A. Zampa", "A. Carey", "G. Ellis",
  "M. Marsh", "N. Ellis", "W. Agar", "T. Head", "D. Short",
];

function pickWeighted<T>(table: Array<[number, T]>): T {
  const total = table.reduce((s, [w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [w, v] of table) {
    r -= w;
    if (r <= 0) return v;
  }
  return table[table.length - 1][1];
}

export function generateOutcome(): DeliveryOutcome {
  const base = pickWeighted(
    Math.random() < 0.12 ? EXTRA_OUTCOMES : LEGAL_OUTCOMES
  );
  return {
    ...base,
    batter: BATTERS[Math.floor(Math.random() * BATTERS.length)],
    bowler: BOWLERS[Math.floor(Math.random() * BOWLERS.length)],
  };
}
