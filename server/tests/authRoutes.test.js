import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createRequireAuth } from "../src/middleware/requireAuth.js";
import { createAuthRouter } from "../src/routes/authRoutes.js";
import { createAuthService } from "../src/services/authService.js";

const jwtSecret = "auth-route-tests-use-a-long-secret-32chars";

function createUserModel() {
  const users = [];
  let id = 0;
  return {
    users,
    Model: class {
      constructor(data) {
        this._id = String(++id);
        Object.assign(this, data, {
          monitorCount: 0,
          publicStatusEnabled: false,
        });
      }

      async save() {
        if (users.some((user) => user.email === this.email)) {
          throw Object.assign(new Error("Duplicate"), { code: 11000 });
        }
        users.push(this);
        return this;
      }

      static async findOne({ email }) {
        return users.find((user) => user.email === email) ?? null;
      }

      static async findById(userId) {
        return users.find((user) => user._id === userId) ?? null;
      }
    },
  };
}

describe("auth API", () => {
  let app;
  let users;
  let hasher;

  beforeEach(() => {
    const userModel = createUserModel();
    users = userModel.users;
    hasher = {
      hash: vi.fn(async (password) => `hashed:${password}`),
      compare: vi.fn(async (password, hash) => hash === `hashed:${password}`),
    };
    const authService = createAuthService({
      UserModel: userModel.Model,
      passwordHasher: hasher,
      secret: jwtSecret,
    });
    const authRoutes = createAuthRouter({
      authService,
      authMiddleware: createRequireAuth({ secret: jwtSecret }),
    });
    app = createApp({ authRoutes });
  });

  it("registers with 201 and returns token plus safe user fields", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ email: "User@Example.com", password: "valid-password" });

    expect(response.status).toBe(201);
    expect(response.body.token).toBeTruthy();
    expect(response.body.user).toMatchObject({
      email: "user@example.com",
      monitorCount: 0,
      publicStatusEnabled: false,
      publicStatusSlug: null,
    });
    expect(response.body.user).not.toHaveProperty("passwordHash");
    expect(hasher.hash).toHaveBeenCalledWith("valid-password", 12);
  });

  it("returns 409 for duplicate registration and 422 for invalid input", async () => {
    const body = { email: "user@example.com", password: "valid-password" };
    expect((await request(app).post("/api/auth/register").send(body)).status).toBe(201);
    const duplicate = await request(app).post("/api/auth/register").send(body);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("CONFLICT");

    const invalid = await request(app).post("/api/auth/register")
      .send({ email: "not-an-email", password: "short" });
    expect(invalid.status).toBe(422);
    expect(invalid.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("logs in with a valid password and rejects invalid credentials", async () => {
    await request(app).post("/api/auth/register")
      .send({ email: "user@example.com", password: "valid-password" });

    const login = await request(app).post("/api/auth/login")
      .send({ email: "USER@example.com", password: "valid-password" });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeTruthy();
    expect(login.body.user).not.toHaveProperty("passwordHash");

    const invalid = await request(app).post("/api/auth/login")
      .send({ email: "user@example.com", password: "wrong-password" });
    expect(invalid.status).toBe(401);
    expect(invalid.body.error.code).toBe("UNAUTHORIZED");

    const oversizedPassword = await request(app).post("/api/auth/login")
      .send({ email: "user@example.com", password: "x".repeat(73) });
    expect(oversizedPassword.status).toBe(422);
  });

  it("protects /me and returns the safe user for a valid Bearer token", async () => {
    const registration = await request(app).post("/api/auth/register")
      .send({ email: "user@example.com", password: "valid-password" });
    const denied = await request(app).get("/api/auth/me");
    expect(denied.status).toBe(401);

    const response = await request(app).get("/api/auth/me")
      .set("Authorization", `Bearer ${registration.body.token}`);
    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe("user@example.com");
    expect(response.body.user).not.toHaveProperty("passwordHash");

    const invalid = await request(app).get("/api/auth/me")
      .set("Authorization", "Bearer invalid-token");
    expect(invalid.status).toBe(401);
  });

  it("serves the health endpoint", async () => {
    const response = await request(app).get("/api/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("allows localhost auth preflight with Authorization and JSON headers", async () => {
    const response = await request(app)
      .options("/api/auth/register")
      .set("Origin", "http://localhost:5173/")
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "authorization,content-type");

    expect(response.status).toBe(204);
    expect(response.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    expect(response.headers["access-control-allow-methods"]).toContain("POST");
    expect(response.headers["access-control-allow-headers"]).toContain("Authorization");
  });

  it("returns a JSON 404 for unknown routes", async () => {
    const response = await request(app).get("/api/not-a-route");
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  it("returns a JSON 400 for malformed JSON", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send('{"email":');
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("BAD_REQUEST");
  });
});
