import { describe, expect, it } from "vitest";
import { loadEnv } from "../src/config/env.js";

describe("environment configuration", () => {
  it("parses valid runtime configuration", () => {
    expect(loadEnv({
      PORT: "5000",
      NODE_ENV: "test",
      MONGO_URI: "mongodb://localhost:27017/pingboard",
      JWT_SECRET: "a-valid-secret-value-at-least-32-characters",
      CLIENT_URL: "https://pingboard.example",
      MONITOR_CAP_PER_USER: "20",
    })).toMatchObject({
      PORT: 5000,
      MONITOR_CAP_PER_USER: 20,
      NODE_ENV: "test",
    });
  });

  it("rejects missing and malformed required configuration", () => {
    expect(() => loadEnv({})).toThrow("Invalid environment configuration");
    expect(() => loadEnv({
      PORT: "not-a-port",
      MONGO_URI: "mongodb://localhost",
      JWT_SECRET: "short",
      CLIENT_URL: "not-a-url",
      MONITOR_CAP_PER_USER: "0",
    })).toThrow("Invalid environment configuration");
  });
});
