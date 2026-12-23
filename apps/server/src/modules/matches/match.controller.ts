import type { Request, Response, NextFunction } from "express";
import { matchService } from "./match.service.js";
import { simulator } from "../../simulator/simulator.service.js";
import { simulateSchema, type SimulateInput } from "./match.dto.js";

export const matchController = {
  async list(_req: Request, res: Response, next: NextFunction) {
    try {
      res.json({ matches: await matchService.listMatches() });
    } catch (err) {
      next(err);
    }
  },

  async get(req: Request, res: Response, next: NextFunction) {
    try {
      res.json(await matchService.getMatch(req.params.id));
    } catch (err) {
      next(err);
    }
  },

  async balls(req: Request, res: Response, next: NextFunction) {
    try {
      const since = Number(req.query.since ?? 0);
      if (!Number.isInteger(since) || since < 0) {
        res.status(400).json({ error: "since must be a non-negative integer" });
        return;
      }
      res.json({ balls: await matchService.getBallsSince(req.params.id, since) });
    } catch (err) {
      next(err);
    }
  },

  async simulate(req: Request, res: Response, next: NextFunction) {
    try {
      const { action } = req.body as SimulateInput;
      switch (action) {
        case "tick":
          await simulator.tickOnce();
          break;
        case "start":
          await simulator.start();
          break;
        case "stop":
          simulator.stop();
          break;
      }
      res.json({ ok: true, running: simulator.running });
    } catch (err) {
      next(err);
    }
  },
};
