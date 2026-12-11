import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  MONGO_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  CLIENT_ORIGIN: z.string().optional(),
  MONITOR_CAP_PER_USER: z.coerce.number().int().positive(),
});

export function loadEnv(source = process.env) {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map(({ path, message }) => `${path.join(".")}: ${message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const rawOrigins = parsed.data.CLIENT_ORIGIN?.trim() || "http://localhost:5173";
  const clientOrigins = rawOrigins.split(",").map((value) => {
    try {
      const url = new URL(value.trim());
      if (!["http:", "https:"].includes(url.protocol)
        || url.username
        || url.password
        || (url.pathname !== "/" && url.pathname !== "")
        || url.search
        || url.hash) {
        throw new Error();
      }
      return url.origin;
    } catch {
      throw new Error(`Invalid environment configuration: CLIENT_ORIGIN must contain comma-separated HTTP(S) origins`);
    }
  });

  return {
    ...parsed.data,
    CLIENT_ORIGINS: [...new Set(clientOrigins)],
  };
}

export const env = loadEnv();
