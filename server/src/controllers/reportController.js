export function createReportController(reportService) {
  return {
    checks: async (req, res) => {
      const result = await reportService.checks(
        req.auth.userId,
        req.params.id,
        req.pagination,
      );
      res.status(200).json(result);
    },
    monitorIncidents: async (req, res) => {
      const result = await reportService.monitorIncidents(
        req.auth.userId,
        req.params.id,
        req.pagination,
      );
      res.status(200).json(result);
    },
    incidents: async (req, res) => {
      const result = await reportService.incidents(req.auth.userId, req.pagination);
      res.status(200).json(result);
    },
    dashboard: async (req, res) => {
      const result = await reportService.dashboard(req.auth.userId);
      res.status(200).json(result);
    },
    publicSettings: async (req, res) => {
      const settings = await reportService.publicSettings(req.auth.userId);
      res.status(200).json({ settings });
    },
    updatePublicSettings: async (req, res) => {
      const settings = await reportService.updatePublicSettings(req.auth.userId, {
        enabled: req.body.enabled,
        slug: req.body.slug,
      });
      res.status(200).json({ settings });
    },
    publicStatus: async (req, res) => {
      const status = await reportService.publicStatus(req.params.slug);
      res.status(200).json(status);
    },
  };
}
