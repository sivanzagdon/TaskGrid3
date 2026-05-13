import * as React from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuthMe } from "@/hooks/useAuthMe";
import { useServiceRequests } from "@/hooks/useServiceRequests";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

const STATUS_FILTER_OPTIONS = [
  { value: "ALL", label: "All statuses" },
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "DONE", label: "Done" },
  { value: "CANCELLED", label: "Cancelled" },
] as const;

export function ServiceRequestsPage() {
  const { data: me } = useAuthMe();
  const [statusFilter, setStatusFilter] = React.useState<string>("ALL");
  const { data, isPending, isError, error, refetch, isFetching } = useServiceRequests(
    statusFilter === "ALL" ? undefined : statusFilter,
  );
  const canManage = me?.user.role === "ADMIN" || me?.user.role === "MANAGER";

  const listError =
    error instanceof ApiError ? error.message : error instanceof Error ? error.message : "Could not load service requests.";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Service requests</h1>
          <p className="text-muted-foreground">Track work linked to customers and technicians.</p>
        </div>
        {canManage && (
          <Button asChild>
            <Link to="/service-requests/new">New request</Link>
          </Button>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <CardTitle>All requests</CardTitle>
            <CardDescription>Filter the table by workflow status.</CardDescription>
          </div>
          <div className="flex w-full max-w-xs flex-col gap-2">
            <Label htmlFor="status-filter">Status</Label>
            <select
              id="status-filter"
              className={cn(
                "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm",
                "ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              )}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              {STATUS_FILTER_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </CardHeader>
        <CardContent>
          {isPending ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : isError ? (
            <div className="rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm">
              <p className="font-medium text-destructive">Failed to load service requests</p>
              <p className="mt-1 text-muted-foreground">{listError}</p>
              <Button variant="outline" size="sm" className="mt-3" type="button" onClick={() => void refetch()}>
                Retry
              </Button>
            </div>
          ) : data?.serviceRequests.length === 0 ? (
            <div className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
              {canManage ? (
                <>
                  <p>No service requests match this filter.</p>
                  <Button asChild className="mt-4">
                    <Link to="/service-requests/new">Create a request</Link>
                  </Button>
                </>
              ) : (
                <p>No service requests match this filter.</p>
              )}
            </div>
          ) : (
            <div className="relative">
              {isFetching && !isPending && (
                <div className="absolute inset-0 z-10 flex items-start justify-end p-2">
                  <span className="rounded-md bg-background/80 px-2 py-1 text-xs text-muted-foreground shadow-sm">
                    Refreshing…
                  </span>
                </div>
              )}
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Assignee</TableHead>
                    <TableHead className="w-[120px] text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data?.serviceRequests.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">
                        <Link to={`/service-requests/${r.id}`} className="text-primary hover:underline">
                          {r.title}
                        </Link>
                      </TableCell>
                      <TableCell>{r.customer_name}</TableCell>
                      <TableCell>{r.status.replace(/_/g, " ")}</TableCell>
                      <TableCell>{r.priority}</TableCell>
                      <TableCell>{r.assignee_email ?? "—"}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" asChild>
                          <Link to={`/service-requests/${r.id}`}>View</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
