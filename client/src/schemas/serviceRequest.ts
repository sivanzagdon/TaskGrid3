import { z } from "zod";

export const serviceRequestCreateSchema = z.object({
  customerId: z.string().min(1, "Pick a customer").pipe(z.uuid("Invalid customer")),
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().max(5000).optional(),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]),
  assignedUserId: z.union([z.string().uuid(), z.literal("")]).optional(),
});

export type ServiceRequestCreateValues = z.infer<typeof serviceRequestCreateSchema>;
