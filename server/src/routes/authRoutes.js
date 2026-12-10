import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { createAuthController } from "../controllers/authController.js";
import requireAuth from "../middleware/requireAuth.js";
import { validateBody } from "../middleware/validateBody.js";
import { createAuthService } from "../services/authService.js";
import { loginSchema, registerSchema } from "../validators/authSchemas.js";

export function createAuthRouter({
  authService = createAuthService(),
  authMiddleware = requireAuth,
} = {}) {
  const router = Router();
  const controller = createAuthController(authService);
  const registerLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  });
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  });

  router.post("/register", registerLimiter, validateBody(registerSchema), controller.register);
  router.post("/login", loginLimiter, validateBody(loginSchema), controller.login);
  router.get("/me", authMiddleware, controller.me);
  return router;
}

export default createAuthRouter();
