import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createRequireAuth } from "../src/middleware/requireAuth.js";
import { createMonitorRouter } from "../src/routes/monitorRoutes.js";
import { createMonitorService } from "../src/services/monitorService.js";
import jwt from "jsonwebtoken";

const secret = "monitor-tests-use-a-long-secret-32chars";

function createModels() {
  const users = [
    { _id: "user-1", monitorCount: 0 },
    { _id: "user-2", monitorCount: 0 },
  ];
  const monitors = [];
  const session = {
    withTransaction: async (operation) => {
      const counts = users.map((user) => user.monitorCount);
      const monitorCount = monitors.length;
      try {
        return await operation();
      } catch (error) {
        users.forEach((user, index) => { user.monitorCount = counts[index]; });
        monitors.length = monitorCount;
        throw error;
      }
    },
    endSession: vi.fn(),
  };
  class UserModel {
    static async findOneAndUpdate(filter, update) {
      const user = users.find((entry) => entry._id === filter._id);
      if (!user || user.monitorCount >= filter.monitorCount.$lt) return null;
      user.monitorCount += update.$inc.monitorCount;
      return user;
    }

    static exists({ _id }) {
      return { session: async () => users.some((entry) => entry._id === _id) };
    }

    static async updateOne({ _id }, update) {
      const user = users.find((entry) => entry._id === _id);
      if (user && user.monitorCount > 0) user.monitorCount += update.$inc.monitorCount;
    }
  }
  class MonitorModel {
    static find(query) {
      return {
        sort: async () => monitors.filter((entry) => entry.userId === query.userId && !entry.deletedAt),
      };
    }

    static async create(records) {
      const record = records[0];
      if (monitors.some((entry) =>
        entry.userId === record.userId
        && entry.normalizedUrl === record.normalizedUrl
        && !entry.deletedAt
      )) {
        throw Object.assign(new Error("Duplicate"), { code: 11000 });
      }
      const monitor = {
        _id: `monitor-${monitors.length + 1}`,
        active: true,
        deletedAt: null,
        intervalSeconds: 60,
        showOnStatusPage: false,
        ...record,
      };
      monitors.push(monitor);
      return [monitor];
    }

    static async findOne(filter) {
      return monitors.find((entry) =>
        entry._id === filter._id
        && entry.userId === filter.userId
        && entry.deletedAt === filter.deletedAt
      ) ?? null;
    }

    static async findOneAndUpdate(filter, update) {
      const monitor = await this.findOne(filter);
      if (!monitor) return null;
      Object.assign(monitor, update.$set);
      return monitor;
    }
  }
  return {
    users,
    monitors,
    UserModel,
    MonitorModel,
    mongo: { startSession: async () => session },
    session,
  };
}

describe("monitor API", () => {
  let app;
  let state;
  let urlValidator;
  let token;

  beforeEach(() => {
    state = createModels();
    urlValidator = vi.fn(async (url) => {
      if (url === "http://localhost") throw Object.assign(new Error("Localhost blocked"), { code: "URL_NOT_ALLOWED" });
      return { normalizedUrl: new URL(url).href };
    });
    const monitorService = createMonitorService({
      MonitorModel: state.MonitorModel,
      UserModel: state.UserModel,
      cap: 2,
      urlValidator,
      mongo: state.mongo,
    });
    app = createApp({
      monitorRoutes: createMonitorRouter({
        monitorService,
        authMiddleware: createRequireAuth({ secret }),
      }),
    });
    token = jwt.sign({ sub: "user-1" }, secret, { expiresIn: "1h" });
  });

  const authorized = (method, path) => request(app)[method](path)
    .set("Authorization", `Bearer ${token}`);

  it("creates and lists a monitor for the authenticated user", async () => {
    const created = await authorized("post", "/api/monitors")
      .send({ name: "Primary", url: "https://example.com", intervalSeconds: 120 });
    expect(created.status).toBe(201);
    expect(created.body.monitor).toMatchObject({
      userId: "user-1",
      normalizedUrl: "https://example.com/",
      intervalSeconds: 120,
    });
    expect(state.users[0].monitorCount).toBe(1);

    const listed = await authorized("get", "/api/monitors");
    expect(listed.status).toBe(200);
    expect(listed.body.monitors).toHaveLength(1);
  });

  it("enforces monitor cap and normalized duplicate conflicts", async () => {
    const body = { name: "Primary", url: "https://example.com" };
    expect((await authorized("post", "/api/monitors").send(body)).status).toBe(201);
    const duplicate = await authorized("post", "/api/monitors").send(body);
    expect(duplicate.status).toBe(409);

    expect((await authorized("post", "/api/monitors")
      .send({ name: "Secondary", url: "https://other.example" })).status).toBe(201);
    const cap = await authorized("post", "/api/monitors")
      .send({ name: "Third", url: "https://third.example" });
    expect(cap.status).toBe(409);
    expect(state.users[0].monitorCount).toBe(2);
  });

  it("returns 422 for unsafe URLs and invalid monitor updates", async () => {
    const unsafe = await authorized("post", "/api/monitors")
      .send({ name: "Local", url: "http://localhost" });
    expect(unsafe.status).toBe(422);

    const invalid = await authorized("patch", "/api/monitors/unknown")
      .send({ intervalSeconds: 59 });
    expect(invalid.status).toBe(422);
  });

  it("isolates monitor reads and updates across users with 404", async () => {
    const created = await authorized("post", "/api/monitors")
      .send({ name: "Primary", url: "https://example.com" });
    const monitorId = created.body.monitor._id;
    const userTwoToken = jwt.sign({ sub: "user-2" }, secret);

    for (const [method, path] of [
      ["get", `/api/monitors/${monitorId}`],
      ["patch", `/api/monitors/${monitorId}`],
      ["delete", `/api/monitors/${monitorId}`],
    ]) {
      const response = await request(app)[method](path)
        .set("Authorization", `Bearer ${userTwoToken}`)
        .send({ name: "Changed" });
      expect(response.status).toBe(404);
    }
  });

  it("updates allowed fields and soft-deletes while decrementing monitorCount", async () => {
    const created = await authorized("post", "/api/monitors")
      .send({ name: "Primary", url: "https://example.com" });
    const id = created.body.monitor._id;

    const updated = await authorized("patch", `/api/monitors/${id}`)
      .send({ name: "Renamed", active: false, showOnStatusPage: true });
    expect(updated.status).toBe(200);
    expect(updated.body.monitor).toMatchObject({
      name: "Renamed",
      active: false,
      showOnStatusPage: true,
    });

    expect((await authorized("delete", `/api/monitors/${id}`)).status).toBe(204);
    expect(state.users[0].monitorCount).toBe(0);
    expect((await authorized("get", `/api/monitors/${id}`)).status).toBe(404);
  });

  it("requires a Bearer token", async () => {
    expect((await request(app).get("/api/monitors")).status).toBe(401);
  });
});
