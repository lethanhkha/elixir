import { z } from "zod";

export const StaffRoleSchema = z.enum([
  "OWNER",
  "MANAGER",
  "CASHIER",
  "BARISTA",
  "INVENTORY",
]);

export type StaffRole = z.infer<typeof StaffRoleSchema>;

export const StaffLoginRequestSchema = z.object({
  login: z.string().trim().min(1, "Vui lòng nhập tên đăng nhập").max(64),
  password: z.string().min(1, "Vui lòng nhập mật khẩu").max(128),
});

export type StaffLoginRequest = z.infer<typeof StaffLoginRequestSchema>;

export const StaffUserDtoSchema = z.object({
  id: z.string().uuid(),
  login: z.string(),
  displayName: z.string(),
  roles: z.array(StaffRoleSchema),
});

export type StaffUserDto = z.infer<typeof StaffUserDtoSchema>;

export const StaffMeResponseSchema = z.object({
  user: StaffUserDtoSchema,
  csrfToken: z.string().min(16),
});

export type StaffMeResponse = z.infer<typeof StaffMeResponseSchema>;
