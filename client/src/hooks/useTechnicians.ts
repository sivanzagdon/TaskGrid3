import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api";
import type { TechnicianOption } from "@/types/serviceRequest";

type TechniciansResponse = { technicians: TechnicianOption[] };

export function useTechnicians(enabled: boolean) {
  return useQuery({
    queryKey: ["technicians"],
    enabled,
    queryFn: () => apiFetch<TechniciansResponse>("/api/users/technicians"),
  });
}
