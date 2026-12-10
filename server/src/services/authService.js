import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import User from "../models/User.js";

const SALT_ROUNDS = 12;

export function toSafeUser(user) {
  return {
    id: String(user._id),
    email: user.email,
    monitorCount: user.monitorCount,
    publicStatusSlug: user.publicStatusSlug ?? null,
    publicStatusEnabled: user.publicStatusEnabled,
  };
}

function unauthorizedError() {
  return Object.assign(new Error("Invalid email or password"), {
    status: 401,
    code: "UNAUTHORIZED",
  });
}

export function createAuthService({
  UserModel = User,
  passwordHasher = bcrypt,
  token = jwt,
  secret = env.JWT_SECRET,
} = {}) {
  return {
    async register({ email, password }) {
      const passwordHash = await passwordHasher.hash(password, SALT_ROUNDS);
      const user = await new UserModel({ email, passwordHash }).save();
      return {
        token: token.sign({ sub: String(user._id) }, secret, { expiresIn: "15m" }),
        user: toSafeUser(user),
      };
    },

    async login({ email, password }) {
      const user = await UserModel.findOne({ email });
      if (!user || !(await passwordHasher.compare(password, user.passwordHash))) {
        throw unauthorizedError();
      }
      return {
        token: token.sign({ sub: String(user._id) }, secret, { expiresIn: "15m" }),
        user: toSafeUser(user),
      };
    },

    async getCurrentUser(userId) {
      const user = await UserModel.findById(userId);
      if (!user) {
        throw Object.assign(new Error("Authentication required"), {
          status: 401,
          code: "UNAUTHORIZED",
        });
      }
      return toSafeUser(user);
    },
  };
}
