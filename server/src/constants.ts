export const USER_ROLES = ["ADMIN", "MANAGER", "TECH"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const JWT_COOKIE_NAME = "fs_token";
