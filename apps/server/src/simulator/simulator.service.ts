import { env } from "../config/env.js";
import { matchService } from "../modules/matches/match.service.js";
import { generateOutcome } from "./outcome.generator.js";

let timer: NodeJS.Timeout | null = null;
let running = false;
let ticking = false;

async function tick(matchId = matchService.demoMatchId) {
  if (ticking && matchId === matchService.demoMatchId) return null;
  if (matchId === matchService.demoMatchId) ticking = true;
  try {
    return await matchService.processDelivery(matchId, generateOutcome());
  } catch (err) {
    console.error("[simulator] delivery failed:", err);
    if (matchId !== matchService.demoMatchId) throw err;
    return null;
  } finally {
    if (matchId === matchService.demoMatchId) ticking = false;
  }
}

function schedule() {
  timer = setTimeout(async () => {
    await tick(matchService.demoMatchId);
    if (running) schedule();
  }, env.DEMO_TICK_MS);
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
  async tickOnce(matchId = matchService.demoMatchId) {
    return tick(matchId);
  },
};
