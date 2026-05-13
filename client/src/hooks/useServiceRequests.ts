import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiFetch, ApiError } from "@/lib/api";
import type { RequestActivity, ServiceRequestDetail, ServiceRequestListRow } from "@/types/serviceRequest";

type ListResponse = { serviceRequests: ServiceRequestListRow[] };
type DetailResponse = { serviceRequest: ServiceRequestDetail; activities: RequestActivity[] };
type DetailMutationResponse = DetailResponse;

export function useServiceRequests(statusFilter: string | undefined) {
  const qs =
    statusFilter && statusFilter !== "ALL" ? `?status=${encodeURIComponent(statusFilter)}` : "";
  return useQuery({
    queryKey: ["service-requests", statusFilter ?? "ALL"],
    queryFn: () => apiFetch<ListResponse>(`/api/service-requests${qs}`),
  });
}

export function useServiceRequest(id: string | undefined) {
  return useQuery({
    queryKey: ["service-requests", id],
    enabled: Boolean(id),
    queryFn: () => apiFetch<DetailResponse>(`/api/service-requests/${id}`),
  });
}

export function useCreateServiceRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      customerId: string;
      title: string;
      description?: string;
      priority?: string;
      status?: string;
      assignedUserId?: string | null;
    }) =>
      apiFetch<{ serviceRequest: ServiceRequestDetail }>("/api/service-requests", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["service-requests"] });
      void qc.invalidateQueries({ queryKey: ["dashboard-counts"] });
    },
  });
}

export function usePatchServiceRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: string;
      body: { status?: string; assignedUserId?: string | null; comment?: string };
    }) =>
      apiFetch<DetailMutationResponse>(`/api/service-requests/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: ["service-requests"] });
      void qc.invalidateQueries({ queryKey: ["service-requests", vars.id] });
      void qc.invalidateQueries({ queryKey: ["dashboard-counts"] });
    },
  });
}

export function useDeleteServiceRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<void>(`/api/service-requests/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["service-requests"] });
      void qc.invalidateQueries({ queryKey: ["dashboard-counts"] });
    },
  });
}

export function isForbidden(err: unknown): boolean {
  return err instanceof ApiError && err.status === 403;
}
