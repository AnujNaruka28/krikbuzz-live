import { matchService } from "../modules/matches/match.service.js";
import { generateOutcome } from "./outcome.generator.js";

const TICK_MS = 3000;

let timer: NodeJS.Timeout | null = null;
let running = false;
let ticking = false;

async function tick() {
  if (ticking) return; // guard against overlapping deliveries
  ticking = true;
  try {
    await matchService.processDelivery(matchService.demoMatchId, generateOutcome());
  } catch (err) {
    console.error("[simulator] delivery failed:", err);
  } finally {
    ticking = false;
  }
}

function schedule() {
  timer = setTimeout(async () => {
    await tick();
    if (running) schedule();
  }, TICK_MS);
}

export const simulator = {
  get running() {
    return running;
  },

  async start() {
    if (running) return;
    running = true;
    schedule();
  },

  stop() {
    running = false;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  },

  /** Process exactly one ball now (admin "tick"). */
  async tickOnce() {
    await tick();
  },
};
