import express from "express";
import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import { errorHandler } from "../src/middleware/errorHandler.js";

describe("centralized error handler", () => {
  it("returns a generic JSON 500 without exposing internal error details", async () => {
    const app = express();
    app.get("/failure", () => {
      throw new Error("sensitive database connection string");
    });
    app.use(errorHandler);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      const response = await request(app).get("/failure");
      expect(response.status).toBe(500);
      expect(response.body.error).toEqual({
        code: "INTERNAL_ERROR",
        message: "Internal server error",
      });
      expect(JSON.stringify(response.body)).not.toContain("sensitive");
    } finally {
      log.mockRestore();
    }
  });
});
