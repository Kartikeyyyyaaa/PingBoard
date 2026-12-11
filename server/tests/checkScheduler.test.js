import { EventEmitter } from "node:events";
import { describe, expect, it, vi } from "vitest";
import { createHttpProbe } from "../src/services/checkService.js";
import { runDueChecks, startScheduler } from "../src/jobs/scheduler.js";

describe("HTTP monitor probe", () => {
  it("does not follow redirects and records non-2xx as failure", async () => {
    const optionsSeen = [];
    const transport = (options, callback) => {
      optionsSeen.push(options);
      const req = new EventEmitter();
      req.end = () => {
        const response = new EventEmitter();
        response.statusCode = 302;
        callback(response);
        process.nextTick(() => response.emit("end"));
      };
      req.destroy = vi.fn();
      return req;
    };
    const lookup = vi.fn();
    const result = await createHttpProbe({
      requestHttp: transport,
      requestHttps: transport,
    })(new URL("https://example.com/redirect"), { lookup, timeoutMs: 100 });

    expect(result).toMatchObject({
      statusCode: 302,
      success: false,
      failureReason: "http_error",
    });
    expect(optionsSeen).toHaveLength(1);
    expect(optionsSeen[0]).toMatchObject({
      hostname: "example.com",
      method: "GET",
      lookup,
    });
  });

  it("enforces the configured timeout", async () => {
    const transport = () => {
      const req = new EventEmitter();
      req.end = () => {};
      req.destroy = vi.fn();
      return req;
    };
    const result = await createHttpProbe({
      requestHttp: transport,
      requestHttps: transport,
    })(new URL("http://example.com"), { lookup: vi.fn(), timeoutMs: 5 });
    expect(result).toMatchObject({ success: false, failureReason: "timeout" });
  });
});

describe("scheduler", () => {
  it("claims due monitors with interval-based nextCheckAt and dispatches checks", async () => {
    const monitor = { _id: "monitor-1", intervalSeconds: 60 };
    const updateCalls = [];
    const findOneAndUpdate = vi.fn(async (...args) => {
      updateCalls.push(args);
      return updateCalls.length === 1 ? monitor : null;
    });
    const checkMonitor = vi.fn(async () => ({ success: true }));
    const results = await runDueChecks({
      MonitorModel: { findOneAndUpdate },
      checkService: { checkMonitor },
      now: new Date("2026-01-01T00:00:00Z"),
    });

    expect(findOneAndUpdate).toHaveBeenCalledTimes(2);
    expect(updateCalls[0][0]).toMatchObject({
      active: true,
      deletedAt: null,
      nextCheckAt: { $lte: new Date("2026-01-01T00:00:00Z") },
    });
    expect(updateCalls[0][1][0].$set.nextCheckAt.$add[1].$multiply).toEqual([
      "$intervalSeconds",
      1000,
    ]);
    expect(updateCalls[0][2]).toMatchObject({
      new: true,
      returnDocument: "after",
      updatePipeline: true,
      sort: { nextCheckAt: 1 },
    });
    expect(checkMonitor).toHaveBeenCalledWith(monitor);
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("fulfilled");
  });

  it("does not start a cron job in test mode", () => {
    expect(startScheduler()).toBeNull();
  });
});
