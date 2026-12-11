import { z } from "zod";

const name = z.string().trim().min(1).max(100);

export const createMonitorSchema = z.object({
  name,
  url: z.string().trim().min(1).max(2048),
  intervalSeconds: z.coerce.number().int().min(60).optional(),
  showOnStatusPage: z.boolean().optional(),
});

export const updateMonitorSchema = z.object({
  name: name.optional(),
  active: z.boolean().optional(),
  intervalSeconds: z.coerce.number().int().min(60).optional(),
  showOnStatusPage: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, {
  message: "At least one field must be provided",
});
