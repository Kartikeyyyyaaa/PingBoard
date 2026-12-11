import { Router } from "express";
import requireAuth from "../middleware/requireAuth.js";
import { validateBody } from "../middleware/validateBody.js";
import { validateQuery } from "../middleware/validateQuery.js";
import { createReportController } from "../controllers/reportController.js";
import { createReportService } from "../services/reportService.js";
import {
  paginationSchema,
  publicStatusSettingsSchema,
} from "../validators/reportSchemas.js";

export function createReportRouter({
  reportService = createReportService(),
  authMiddleware = requireAuth,
} = {}) {
  const router = Router();
  const controller = createReportController(reportService);
  router.get("/dashboard", authMiddleware, controller.dashboard);
  router.get("/incidents", authMiddleware, validateQuery(paginationSchema), controller.incidents);
  router.get("/settings/public-status", authMiddleware, controller.publicSettings);
  router.patch(
    "/settings/public-status",
    authMiddleware,
    validateBody(publicStatusSettingsSchema),
    controller.updatePublicSettings,
  );
  router.get("/public/status/:slug", controller.publicStatus);
  return router;
}

export default createReportRouter();
