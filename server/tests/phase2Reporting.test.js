import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import { createApp } from "../src/app.js";
import { createMonitorRouter } from "../src/routes/monitorRoutes.js";
import { createReportRouter } from "../src/routes/reportRoutes.js";
import { createReportService } from "../src/services/reportService.js";
import { createIncidentService } from "../src/services/incidentService.js";
import { createRequireAuth } from "../src/middleware/requireAuth.js";

const secret = "reporting-tests-use-a-long-secret-32chars";

function query(rows) {
  let result = [...rows];
  return {
    sort(sortBy) {
      const [[field, direction]] = Object.entries(sortBy);
      result.sort((left, right) => (
        direction < 0
          ? new Date(right[field]) - new Date(left[field])
          : new Date(left[field]) - new Date(right[field])
      ));
      return this;
    },
    skip(count) {
      result = result.slice(count);
      return this;
    },
    limit(count) {
      result = result.slice(0, count);
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve(result).then(resolve, reject);
    },
  };
}

function matches(document, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    const actual = document[key];
    if (expected && typeof expected === "object" && !Array.isArray(expected)) {
      if ("$in" in expected) {
        return expected.$in.some((value) => String(value) === String(actual));
      }
      if ("$gte" in expected) return new Date(actual) >= expected.$gte;
      return true;
    }
    return String(actual) === String(expected);
  });
}

describe("incident state machine", () => {
  it("opens on the third failed check and resolves on success with sampled downtime", async () => {
    const monitor = {
      _id: "monitor-1",
      userId: "user-1",
      consecutiveFailures: 0,
      consecutiveFailureStartedAt: null,
      currentIncidentId: null,
    };
    const incidents = [];
    const MonitorModel = {
      updateOne: vi.fn(async (_filter, { $set }) => Object.assign(monitor, $set)),
    };
    const IncidentModel = {
      create: vi.fn(async ([data]) => {
        const incident = { _id: "incident-1", ...data };
        incidents.push(incident);
        return [incident];
      }),
      findOneAndUpdate: vi.fn(async ({ _id }, { $set }) => {
        const incident = incidents.find((entry) => entry._id === _id);
        if (incident) Object.assign(incident, $set);
        return incident;
      }),
    };
    const service = createIncidentService({ MonitorModel, IncidentModel });
    const firstFailure = new Date("2026-01-01T00:00:00Z");
    const secondFailure = new Date("2026-01-01T00:01:00Z");
    const thirdFailure = new Date("2026-01-01T00:02:00Z");
    const recovery = new Date("2026-01-01T00:05:00Z");

    await service.recordOutcome(monitor, { success: false, checkedAt: firstFailure });
    await service.recordOutcome(monitor, { success: false, checkedAt: secondFailure });
    expect(incidents).toHaveLength(0);

    await service.recordOutcome(monitor, { success: false, checkedAt: thirdFailure });
    expect(incidents).toHaveLength(1);
    expect(incidents[0]).toMatchObject({
      startedAt: firstFailure,
      openedAt: thirdFailure,
      state: "open",
    });

    await service.recordOutcome(monitor, { success: true, checkedAt: recovery });
    expect(incidents[0]).toMatchObject({
      state: "resolved",
      resolvedAt: recovery,
      downtimeMs: 5 * 60 * 1000,
    });
    expect(monitor).toMatchObject({
      consecutiveFailures: 0,
      consecutiveFailureStartedAt: null,
      currentIncidentId: null,
    });
  });
});

describe("dashboard and public status API", () => {
  let app;
  let monitor;
  let visibleIncident;
  let user;
  let authToken;

  beforeEach(() => {
    const now = new Date("2026-01-02T00:00:00Z");
    monitor = {
      _id: "monitor-public",
      userId: "user-1",
      name: "Website",
      normalizedUrl: "https://private-url.example",
      lastStatus: "up",
      lastCheckedAt: now,
      showOnStatusPage: true,
      deletedAt: null,
      createdAt: now,
    };
    const hiddenMonitor = {
      ...monitor,
      _id: "monitor-hidden",
      name: "Private",
      showOnStatusPage: false,
    };
    user = {
      _id: "user-1",
      publicStatusEnabled: false,
      publicStatusSlug: "acme",
    };
    visibleIncident = {
      _id: "incident-1",
      userId: "user-1",
      monitorId: "monitor-public",
      state: "resolved",
      startedAt: new Date("2026-01-01T23:00:00Z"),
      openedAt: new Date("2026-01-01T23:02:00Z"),
      resolvedAt: now,
      downtimeMs: 60 * 60 * 1000,
      internalNote: "must not leak",
      createdAt: now,
    };
    const checks = [
      { monitorId: "monitor-public", checkedAt: new Date(now.getTime() - 1_000), success: true },
      { monitorId: "monitor-public", checkedAt: new Date(now.getTime() - 2_000), success: false },
      { monitorId: "monitor-hidden", checkedAt: new Date(now.getTime() - 3_000), success: true },
    ];
    const MonitorModel = {
      find: vi.fn((filter) => query(
        [monitor, hiddenMonitor].filter((entry) => matches(entry, filter)),
      )),
      findOne: vi.fn(async (filter) => (
        monitor._id === filter._id
          && monitor.userId === filter.userId
          && monitor.deletedAt === filter.deletedAt
          ? monitor
          : null
      )),
    };
    const CheckResultModel = {
      find: vi.fn((filter) => query(checks.filter((entry) => matches(entry, filter)))),
      countDocuments: vi.fn(async (filter) => checks.filter((entry) => matches(entry, filter)).length),
    };
    const IncidentModel = {
      find: vi.fn((filter) => query([visibleIncident].filter((entry) => matches(entry, filter)))),
      countDocuments: vi.fn(async (filter) => [visibleIncident].filter((entry) => matches(entry, filter)).length),
    };
    const UserModel = {
      findById: vi.fn(async (id) => (id === user._id ? user : null)),
      findOne: vi.fn(async (filter) => (
        filter.publicStatusSlug === user.publicStatusSlug
          && filter.publicStatusEnabled === user.publicStatusEnabled
          ? user
          : null
      )),
      findOneAndUpdate: vi.fn(async (_filter, { $set }) => Object.assign(user, $set)),
    };
    const reportService = createReportService({
      MonitorModel,
      CheckResultModel,
      IncidentModel,
      UserModel,
      clock: () => now,
    });
    app = createApp({
      monitorRoutes: createMonitorRouter({
        monitorService: {},
        reportService,
        authMiddleware: createRequireAuth({ secret }),
      }),
      reportRoutes: createReportRouter({
        reportService,
        authMiddleware: createRequireAuth({ secret }),
      }),
    });
    authToken = jwt.sign({ sub: "user-1" }, secret);
  });

  it("returns dashboard counts and sampled uptime", async () => {
    const response = await request(app)
      .get("/api/dashboard")
      .set("Authorization", `Bearer ${authToken}`);
    expect(response.status).toBe(200);
    expect(response.body.stats).toMatchObject({
      monitorCount: 2,
      upCount: 2,
      downCount: 0,
      sampledUptimePercent: 66.66666666666666,
    });
    expect(response.body.monitors[0]).toHaveProperty("uptimePercent");
    expect(response.body.monitors[0]).not.toHaveProperty("normalizedUrl");
  });

  it("supports enabling public status and exposes only opted-in monitors", async () => {
    const update = await request(app)
      .patch("/api/settings/public-status")
      .set("Authorization", `Bearer ${authToken}`)
      .send({ enabled: true, slug: "acme" });
    expect(update.status).toBe(200);

    const response = await request(app).get("/api/public/status/acme");
    expect(response.status).toBe(200);
    expect(response.body.monitors).toEqual([{
      id: "monitor-public",
      name: "Website",
      status: "up",
      lastCheckedAt: "2026-01-02T00:00:00.000Z",
    }]);
    expect(response.body.incidents[0]).not.toHaveProperty("internalNote");
    expect(response.body.monitors[0]).not.toHaveProperty("normalizedUrl");
  });

  it("returns 404 for a disabled or unknown public status page", async () => {
    expect((await request(app).get("/api/public/status/acme")).status).toBe(404);
    user.publicStatusEnabled = true;
    expect((await request(app).get("/api/public/status/not-acme")).status).toBe(404);
  });

  it("paginates owned check and incident history and hides foreign monitor history", async () => {
    user.publicStatusEnabled = true;
    const checks = await request(app)
      .get("/api/monitors/monitor-public/checks?page=1&limit=1")
      .set("Authorization", `Bearer ${authToken}`);
    expect(checks.status).toBe(200);
    expect(checks.body.checks).toHaveLength(1);
    expect(checks.body.total).toBe(2);
    expect(checks.body.limit).toBe(1);

    const incidents = await request(app)
      .get("/api/monitors/monitor-public/incidents?page=1&limit=1")
      .set("Authorization", `Bearer ${authToken}`);
    expect(incidents.status).toBe(200);
    expect(incidents.body.incidents).toHaveLength(1);

    const foreign = jwt.sign({ sub: "user-2" }, secret);
    expect((await request(app)
      .get("/api/monitors/monitor-public/checks")
      .set("Authorization", `Bearer ${foreign}`)).status).toBe(404);
  });
});
