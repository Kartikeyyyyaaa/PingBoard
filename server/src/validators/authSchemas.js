import { z } from "zod";

const withinBcryptLimit = (value) => Buffer.byteLength(value, "utf8") <= 72;
const passwordSchema = z.string()
  .min(8)
  .refine(withinBcryptLimit, {
    message: "Password must not exceed 72 bytes",
  });

export const registerSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(1).refine(withinBcryptLimit, {
    message: "Password must not exceed 72 bytes",
  }),
});
