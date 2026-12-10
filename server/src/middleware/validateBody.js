export function validateBody(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      next(Object.assign(new Error("Request validation failed"), {
        status: 422,
        code: "VALIDATION_ERROR",
        details: result.error.issues.map(({ path, message }) => ({
          path: path.join("."),
          message,
        })),
      }));
      return;
    }
    req.body = result.data;
    next();
  };
}
