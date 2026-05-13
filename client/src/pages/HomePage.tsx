import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthMe } from "@/hooks/useAuthMe";
import { useDashboardCounts } from "@/hooks/useDashboardCounts";
import { ApiError } from "@/lib/api";

export function HomePage() {
  const { data } = useAuthMe();
  const user = data?.user;
  const canManage = user?.role === "ADMIN" || user?.role === "MANAGER";
  const { data: counts, isPending, isError, error, refetch } = useDashboardCounts();

  const countsError =
    error instanceof ApiError ? error.message : error instanceof Error ? error.message : "Could not load dashboard counts.";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Home</h1>
        <p className="text-muted-foreground">Welcome back{user ? `, ${user.email}` : ""}.</p>
      </div>

      <div>
        <h2 className="mb-3 text-lg font-medium tracking-tight">Request pipeline</h2>
        {isPending ? (
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : isError ? (
          <Card className="border-destructive/40 bg-destructive/5">
            <CardHeader className="py-4">
              <CardTitle className="text-base text-destructive">Dashboard unavailable</CardTitle>
              <CardDescription>{countsError}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" size="sm" type="button" onClick={() => void refetch()}>
                Retry
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Open</CardDescription>
                <CardTitle className="text-3xl tabular-nums">{counts?.open ?? 0}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">Excludes done and cancelled.</CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Urgent & active</CardDescription>
                <CardTitle className="text-3xl tabular-nums">{counts?.urgent ?? 0}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">Priority urgent, not completed.</CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Completed</CardDescription>
                <CardTitle className="text-3xl tabular-nums">{counts?.completed ?? 0}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">Status done.</CardContent>
            </Card>
          </div>
        )}
      </div>

      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle>Getting started</CardTitle>
          <CardDescription>
            {canManage
              ? "Create customers, open service requests, and assign technicians from the Service requests area."
              : "You can browse customers and service requests. Ask a manager if you need changes."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Link
            to="/service-requests"
            className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Service requests
          </Link>
          <Link
            to="/customers"
            className="inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-4 text-sm font-medium hover:bg-muted"
          >
            Customers
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
