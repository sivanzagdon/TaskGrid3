import { z } from "zod";

const optionalEmail = z.preprocess(
  (val) => (val === "" || val === null || val === undefined ? undefined : val),
  z.string().trim().email().optional(),
);

export const customerFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  email: optionalEmail,
  phone: z
    .string()
    .trim()
    .max(50)
    .optional()
    .transform((s) => (s === "" ? null : s)),
});

export type CustomerFormValues = z.infer<typeof customerFormSchema>;
