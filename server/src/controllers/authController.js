export function createAuthController(authService) {
  return {
    register: async (req, res) => {
      const result = await authService.register(req.body);
      res.status(201).json(result);
    },

    login: async (req, res) => {
      const result = await authService.login(req.body);
      res.status(200).json(result);
    },

    me: async (req, res) => {
      const user = await authService.getCurrentUser(req.auth.userId);
      res.status(200).json({ user });
    },
  };
}
