import "dotenv/config";
import app from "./app.js";
import { env } from "./config/env.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { startScheduler } from "./jobs/scheduler.js";

export async function startServer() {
  await connectDatabase();
  const scheduler = startScheduler();
  const server = app.listen(env.PORT, () => {
    console.log(`PingBoard API listening on port ${env.PORT}`);
  });

  const shutdown = async () => {
    scheduler?.stop();
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
  return server;
}

if (process.env.NODE_ENV !== "test") {
  startServer().catch((error) => {
    console.error("PingBoard API startup failed", error.message);
    process.exitCode = 1;
  });
}
