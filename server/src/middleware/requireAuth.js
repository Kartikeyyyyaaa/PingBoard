import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export function createRequireAuth({ token = jwt, secret = env.JWT_SECRET } = {}) {
  return (req, _res, next) => {
    const authorization = req.get("authorization");
    const match = /^Bearer\s+([^\s]+)$/i.exec(authorization ?? "");
    if (!match) {
      next(Object.assign(new Error("Authentication required"), {
        status: 401,
        code: "UNAUTHORIZED",
      }));
      return;
    }
    try {
      const payload = token.verify(match[1], secret);
      if (typeof payload.sub !== "string" || payload.sub.length === 0) {
        throw new Error("Missing token subject");
      }
      req.auth = { userId: payload.sub };
      next();
    } catch {
      next(Object.assign(new Error("Authentication required"), {
        status: 401,
        code: "UNAUTHORIZED",
      }));
    }
  };
}

export default createRequireAuth();
