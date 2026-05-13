import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthMe } from "@/hooks/useAuthMe";
import { isForbidden, useDeleteServiceRequest, usePatchServiceRequest, useServiceRequest } from "@/hooks/useServiceRequests";
import { useTechnicians } from "@/hooks/useTechnicians";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

const selectClass = cn(
  "flex h-10 w-full max-w-md rounded-md border border-input bg-background px-3 py-2 text-sm",
  "ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
);

const textareaClass = cn(
  "flex min-h-[88px] w-full max-w-md rounded-md border border-input bg-background px-3 py-2 text-sm",
  "ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
);

const STATUSES = ["OPEN", "IN_PROGRESS", "DONE", "CANCELLED"] as const;

export function ServiceRequestDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: me } = useAuthMe();
  const { data, isPending, isError, error, refetch, isFetching } = useServiceRequest(id);
  const patch = usePatchServiceRequest();
  const del = useDeleteServiceRequest();
  const canManage = me?.user.role === "ADMIN" || me?.user.role === "MANAGER";
  const { data: techData } = useTechnicians(canManage);

  const [status, setStatus] = React.useState("");
  const [assignId, setAssignId] = React.useState<string>("");
  const [comment, setComment] = React.useState("");

  const sr = data?.serviceRequest;
  const activities = data?.activities ?? [];

  React.useEffect(() => {
    if (sr) {
      setStatus(sr.status);
      setAssignId(sr.assigned_user_id ?? "");
    }
  }, [sr?.id, sr?.status, sr?.assigned_user_id]);

  const dirtyStatus = Boolean(sr && status !== sr.status);
  const dirtyAssign = Boolean(
    sr &&
      ((assignId === "" && sr.assigned_user_id != null) ||
        (assignId !== "" && assignId !== (sr.assigned_user_id ?? ""))),
  );
  const canApplyWork = canManage && (dirtyStatus || dirtyAssign) && id;

  const detailError = error instanceof ApiError ? error.message : error instanceof Error ? error.message : "Could not load request.";

  const patchErr = patch.error instanceof ApiError ? patch.error.message : patch.error instanceof Error ? patch.error.message : null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Service request</h1>
          <p className="text-muted-foreground">Review details, assignment, and activity.</p>
        </div>
        <Button variant="outline" asChild>
          <Link to="/service-requests">Back to list</Link>
        </Button>
      </div>

      {isPending && !sr ? (
        <div className="space-y-4">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : isError || !sr ? (
        <Card>
          <CardHeader>
            <CardTitle>Request unavailable</CardTitle>
            <CardDescription>{detailError}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button type="button" variant="outline" onClick={() => void refetch()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {isFetching && !isPending && (
            <p className="text-xs text-muted-foreground" aria-live="polite">
              Refreshing…
            </p>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-xl">{sr.title}</CardTitle>
              <CardDescription>
                Customer:{" "}
                <span className="font-medium text-foreground">{sr.customer_name}</span> · Priority {sr.priority} · Status{" "}
                {sr.status.replace(/_/g, " ")}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {sr.description ? (
                <div>
                  <h3 className="text-sm font-medium">Description</h3>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{sr.description}</p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No description provided.</p>
              )}

              {canManage ? (
                <div className="space-y-4 border-t pt-4">
                  <h3 className="text-sm font-medium">Update status & assignment</h3>
                  <div className="flex flex-wrap gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="sr-status">Status</Label>
                      <select
                        id="sr-status"
                        className={selectClass}
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s.replace(/_/g, " ")}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="sr-assign">Technician</Label>
                      <select
                        id="sr-assign"
                        className={selectClass}
                        value={assignId}
                        onChange={(e) => setAssignId(e.target.value)}
                      >
                        <option value="">Unassigned</option>
                        {techData?.technicians.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.email}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {patchErr && (
                    <p className="text-sm text-destructive">
                      {isForbidden(patch.error) ? "You do not have permission to update this request." : patchErr}
                    </p>
                  )}
                  <Button
                    type="button"
                    disabled={!canApplyWork || patch.isPending}
                    onClick={() => {
                      if (!id || !canApplyWork) return;
                      const body: { status?: string; assignedUserId?: string | null } = {};
                      if (dirtyStatus) body.status = status;
                      if (dirtyAssign) body.assignedUserId = assignId === "" ? null : assignId;
                      patch.mutate({ id, body });
                    }}
                  >
                    {patch.isPending ? "Saving…" : "Save changes"}
                  </Button>
                </div>
              ) : null}

              {canManage ? (
                <div className="space-y-2 border-t pt-4">
                  <h3 className="text-sm font-medium">Add comment</h3>
                  <textarea
                    className={textareaClass}
                    placeholder="Visible in the activity log…"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={!comment.trim() || patch.isPending}
                    onClick={() => {
                      if (!id || !comment.trim()) return;
                      patch.mutate(
                        { id, body: { comment: comment.trim() } },
                        {
                          onSuccess: () => setComment(""),
                        },
                      );
                    }}
                  >
                    Post comment
                  </Button>
                </div>
              ) : null}

              {canManage && (
                <div className="border-t pt-4">
                  <Button
                    variant="destructive"
                    type="button"
                    disabled={del.isPending}
                    onClick={() => {
                      if (!window.confirm("Delete this service request permanently?")) return;
                      del.mutate(id!, {
                        onSuccess: () => navigate("/service-requests"),
                      });
                    }}
                  >
                    {del.isPending ? "Deleting…" : "Delete request"}
                  </Button>
                  {del.isError && (
                    <p className="mt-2 text-sm text-destructive">
                      {del.error instanceof ApiError ? del.error.message : "Delete failed."}
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Activity</CardTitle>
              <CardDescription>Creates, status changes, assignments, and comments.</CardDescription>
            </CardHeader>
            <CardContent>
              {activities.length === 0 ? (
                <p className="text-sm text-muted-foreground">No activity yet.</p>
              ) : (
                <ul className="space-y-4">
                  {activities.map((a) => (
                    <li key={a.id} className="border-l-2 border-muted pl-4 text-sm">
                      <div className="font-medium text-foreground">{a.type.replace(/_/g, " ")}</div>
                      {a.message && <p className="mt-1 text-muted-foreground">{a.message}</p>}
                      <p className="mt-1 text-xs text-muted-foreground">
                        {a.actor_email ?? "System"} · {new Date(a.created_at).toLocaleString()}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
