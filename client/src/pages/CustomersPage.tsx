import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuthMe } from "@/hooks/useAuthMe";
import { isForbidden, useCustomers, useDeleteCustomer } from "@/hooks/useCustomers";
import { ApiError } from "@/lib/api";

export function CustomersPage() {
  const { data: me } = useAuthMe();
  const { data, isPending, isError, error, refetch, isFetching } = useCustomers();
  const del = useDeleteCustomer();
  const canManage = me?.user.role === "ADMIN" || me?.user.role === "MANAGER";

  const listError =
    error instanceof ApiError ? error.message : error instanceof Error ? error.message : "Could not load customers.";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Customers</h1>
          <p className="text-muted-foreground">Directory of customer accounts for service requests.</p>
        </div>
        {canManage && (
          <Button asChild>
            <Link to="/customers/new">New customer</Link>
          </Button>
        )}
      </div>

      {del.isError && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardHeader className="py-3">
            <CardTitle className="text-base text-destructive">Could not delete</CardTitle>
            <CardDescription>
              {isForbidden(del.error)
                ? "Your role cannot delete customers (managers and admins only)."
                : del.error instanceof ApiError
                  ? del.error.message
                  : "Unexpected error."}
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>All customers</CardTitle>
          <CardDescription>
            {canManage ? "Create, edit, or remove entries as needed." : "You have read-only access to this list."}
          </CardDescription>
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
              <p className="font-medium text-destructive">Failed to load customers</p>
              <p className="mt-1 text-muted-foreground">{listError}</p>
              <Button variant="outline" size="sm" className="mt-3" type="button" onClick={() => void refetch()}>
                Retry
              </Button>
            </div>
          ) : data?.customers.length === 0 ? (
            <div className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
              {canManage ? (
                <>
                  <p>No customers yet.</p>
                  <Button asChild className="mt-4">
                    <Link to="/customers/new">Create the first customer</Link>
                  </Button>
                </>
              ) : (
                <p>No customers have been added yet.</p>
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
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead className="w-[160px] text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data?.customers.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell>{c.email ?? "—"}</TableCell>
                      <TableCell>{c.phone ?? "—"}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {canManage && (
                            <>
                              <Button variant="outline" size="sm" asChild>
                                <Link to={`/customers/${c.id}/edit`}>Edit</Link>
                              </Button>
                              <Button
                                variant="destructive"
                                size="sm"
                                type="button"
                                disabled={del.isPending}
                                onClick={() => {
                                  if (!window.confirm(`Delete customer “${c.name}”?`)) return;
                                  del.mutate(c.id);
                                }}
                              >
                                Delete
                              </Button>
                            </>
                          )}
                        </div>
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
