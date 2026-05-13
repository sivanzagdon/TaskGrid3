import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api";

type CountsResponse = { open: number; urgent: number; completed: number };

export function useDashboardCounts() {
  return useQuery({
    queryKey: ["dashboard-counts"],
    queryFn: () => apiFetch<CountsResponse>("/api/dashboard/counts"),
  });
}
