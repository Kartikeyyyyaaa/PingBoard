import { Router } from "express";
import requireAuth from "../middleware/requireAuth.js";
import { validateBody } from "../middleware/validateBody.js";
import { createMonitorController } from "../controllers/monitorController.js";
import { createMonitorService } from "../services/monitorService.js";
import { createReportController } from "../controllers/reportController.js";
import { createReportService } from "../services/reportService.js";
import { validateQuery } from "../middleware/validateQuery.js";
import { paginationSchema } from "../validators/reportSchemas.js";
import { createMonitorSchema, updateMonitorSchema } from "../validators/monitorSchemas.js";

export function createMonitorRouter({
  monitorService = createMonitorService(),
  authMiddleware = requireAuth,
  reportService = createReportService(),
} = {}) {
  const router = Router();
  const controller = createMonitorController(monitorService);
  const reportController = createReportController(reportService);

  router.use(authMiddleware);
  router.get("/", controller.list);
  router.post("/", validateBody(createMonitorSchema), controller.create);
  router.get("/:id/checks", validateQuery(paginationSchema), reportController.checks);
  router.get("/:id/incidents", validateQuery(paginationSchema), reportController.monitorIncidents);
  router.get("/:id", controller.get);
  router.patch("/:id", validateBody(updateMonitorSchema), controller.update);
  router.delete("/:id", controller.remove);
  return router;
}

export default createMonitorRouter();
