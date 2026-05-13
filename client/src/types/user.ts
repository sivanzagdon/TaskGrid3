export type UserRole = "ADMIN" | "MANAGER" | "TECH";

export type AuthUser = {
  id: string;
  email: string;
  role: UserRole;
};
