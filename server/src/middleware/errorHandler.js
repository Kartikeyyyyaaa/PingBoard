export function errorHandler(error, _req, res, _next) {
  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({
      error: { code: "BAD_REQUEST", message: "Invalid JSON body" },
    });
  }
  if (error?.name === "ValidationError") {
    return res.status(422).json({
      error: { code: "VALIDATION_ERROR", message: "Request validation failed" },
    });
  }
  if (error?.code === 11000) {
    return res.status(409).json({
      error: { code: "CONFLICT", message: "Resource already exists" },
    });
  }

  const status = Number.isInteger(error?.status) ? error.status : 500;
  const knownCodes = new Set(["UNAUTHORIZED", "VALIDATION_ERROR", "NOT_FOUND", "CONFLICT"]);
  const code = knownCodes.has(error?.code)
    ? error.code
    : status === 401 ? "UNAUTHORIZED" : "INTERNAL_ERROR";
  const message = status < 500 ? error.message : "Internal server error";
  if (status >= 500) console.error("Unhandled request error", error);
  return res.status(status).json({
    error: {
      code,
      message,
      ...(status === 422 && error.details ? { details: error.details } : {}),
    },
  });
}
