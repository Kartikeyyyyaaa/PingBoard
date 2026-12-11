import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/errorHandler.js";
import authRouter from "./routes/authRoutes.js";
import monitorRouter from "./routes/monitorRoutes.js";
import reportRouter from "./routes/reportRoutes.js";

const corsOptions = {
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    let normalizedOrigin;
    try {
      normalizedOrigin = new URL(origin).origin;
    } catch {
      return callback(null, false);
    }
    return callback(
      null,
      env.CLIENT_ORIGINS.includes(normalizedOrigin) ? normalizedOrigin : false,
    );
  },
  allowedHeaders: ["Content-Type", "Authorization"],
  methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  optionsSuccessStatus: 204,
};

export function createApp({
  authRoutes = authRouter,
  monitorRoutes = monitorRouter,
  reportRoutes = reportRouter,
} = {}) {
  const app = express();

  app.use(helmet());
  app.use(cors(corsOptions));
  app.options(/.*/, cors(corsOptions));
  app.use(express.json({ limit: "16kb" }));
  app.use("/api", rateLimit({ windowMs: 60_000, limit: 100 }));

  app.get("/api/health", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });
  app.use("/api/auth", authRoutes);
  app.use("/api/monitors", monitorRoutes);
  app.use("/api", reportRoutes);
  app.use((_req, res) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Not found" } });
  });
  app.use(errorHandler);

  return app;
}

export default createApp();
