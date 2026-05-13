import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api";
import type { AuthUser } from "@/types/user";

type MeResponse = { user: AuthUser };

export function useAuthMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => apiFetch<MeResponse>("/api/me"),
    retry: false,
    staleTime: 0,
  });
}
