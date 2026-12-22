import { z } from "zod";

export const GuestSessionResponseSchema = z.object({
  customerId: z.string().uuid(),
  displayName: z.string().min(1),
  csrfToken: z.string().min(16),
  realm: z.literal("CUSTOMER"),
});

export type GuestSessionResponse = z.infer<typeof GuestSessionResponseSchema>;
