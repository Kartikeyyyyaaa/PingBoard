import { z } from "zod";

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const publicStatusSettingsSchema = z.object({
  enabled: z.boolean(),
  slug: z.string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])?$/)
    .optional(),
}).refine((value) => !value.enabled || Boolean(value.slug), {
  message: "A slug is required when the public page is enabled",
  path: ["slug"],
});
