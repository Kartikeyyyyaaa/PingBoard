export function createMonitorController(monitorService) {
  return {
    list: async (req, res) => {
      const monitors = await monitorService.list(req.auth.userId);
      res.status(200).json({ monitors });
    },
    create: async (req, res) => {
      const monitor = await monitorService.create(req.auth.userId, req.body);
      res.status(201).json({ monitor });
    },
    get: async (req, res) => {
      const monitor = await monitorService.get(req.auth.userId, req.params.id);
      res.status(200).json({ monitor });
    },
    update: async (req, res) => {
      const monitor = await monitorService.update(
        req.auth.userId,
        req.params.id,
        req.body,
      );
      res.status(200).json({ monitor });
    },
    remove: async (req, res) => {
      await monitorService.remove(req.auth.userId, req.params.id);
      res.status(204).end();
    },
  };
}
