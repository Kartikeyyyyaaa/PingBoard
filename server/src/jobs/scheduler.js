import cron from "node-cron";
import Monitor from "../models/Monitor.js";
import { createCheckService } from "../services/checkService.js";

export async function runDueChecks({
  MonitorModel = Monitor,
  checkService = createCheckService(),
  now = new Date(),
} = {}) {
  const claims = [];
  while (true) {
    const monitor = await MonitorModel.findOneAndUpdate(
      { active: true, deletedAt: null, nextCheckAt: { $lte: now } },
      [{
        $set: {
          nextCheckAt: {
            $add: [
              { $max: ["$nextCheckAt", now] },
              { $multiply: ["$intervalSeconds", 1000] },
            ],
          },
        },
      }],
      {
        new: true,
        returnDocument: "after",
        updatePipeline: true,
        sort: { nextCheckAt: 1 },
      },
    );
    if (!monitor) break;
    claims.push(checkService.checkMonitor(monitor));
  }
  return Promise.allSettled(claims);
}

export function startScheduler(options = {}) {
  if (process.env.NODE_ENV === "test") return null;
  return cron.schedule("*/15 * * * * *", () => {
    runDueChecks(options).catch((error) => {
      console.error("Monitor scheduler tick failed", error);
    });
  });
}
