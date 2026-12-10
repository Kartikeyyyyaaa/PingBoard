import { describe, expect, it } from "vitest";
import { CheckResult, Incident, Monitor, User } from "../src/models/index.js";

describe("Mongoose schemas", () => {
  it("applies safe user defaults and normalization", () => {
    const user = new User({ email: "  Person@Example.com ", passwordHash: "hash" });
    expect(user.email).toBe("person@example.com");
    expect(user.monitorCount).toBe(0);
    expect(user.publicStatusEnabled).toBe(false);
  });

  it("applies monitor scheduling/status defaults and interval minimum", async () => {
    const monitor = new Monitor({
      userId: "507f1f77bcf86cd799439011",
      name: "Primary",
      normalizedUrl: "https://example.com",
    });
    expect(monitor.active).toBe(true);
    expect(monitor.intervalSeconds).toBe(60);
    expect(monitor.timeoutMs).toBe(5000);
    expect(monitor.lastStatus).toBe("pending");
    monitor.intervalSeconds = 59;
    await expect(monitor.validate()).rejects.toHaveProperty("errors.intervalSeconds");
  });

  it("declares check retention and open-incident uniqueness indexes", () => {
    expect(CheckResult.schema.indexes()).toContainEqual([
      { checkedAt: 1 },
      { expireAfterSeconds: 7776000 },
    ]);
    expect(Incident.schema.indexes()).toContainEqual([
      { monitorId: 1 },
      { unique: true, partialFilterExpression: { state: "open" } },
    ]);
  });
});
