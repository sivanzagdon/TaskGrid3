import * as React from "react";
import { Outlet, NavLink, Navigate, useLocation } from "react-router-dom";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthMe } from "@/hooks/useAuthMe";
import { useLogout } from "@/hooks/useAuthMutations";
import { cn } from "@/lib/utils";
import type { AuthUser, UserRole } from "@/types/user";

function navClass({ isActive }: { isActive: boolean }) {
  return cn(
    "block rounded-md px-3 py-2 text-sm font-medium transition-colors",
    isActive ? "bg-secondary text-secondary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
  );
}

function roleBadgeClass(role: UserRole) {
  switch (role) {
    case "ADMIN":
      return "bg-primary/15 text-primary";
    case "MANAGER":
      return "bg-secondary text-secondary-foreground";
    default:
      return "bg-muted text-muted-foreground";
  }
}

function AppShell({ user, children }: { user: AuthUser; children: React.ReactNode }) {
  const logout = useLogout();
  const canManageCustomers = user.role === "ADMIN" || user.role === "MANAGER";

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b bg-card md:w-56 md:border-b-0 md:border-r">
        <div className="flex h-14 items-center border-b px-4 font-semibold tracking-tight">Field Service</div>
        <nav className="flex flex-col gap-1 p-3">
          <NavLink to="/" end className={navClass}>
            Home
          </NavLink>
          <NavLink to="/service-requests" className={navClass}>
            Service requests
          </NavLink>
          <NavLink to="/customers" className={navClass}>
            Customers
            {!canManageCustomers && (
              <span className="ml-1 text-xs font-normal text-muted-foreground">(view)</span>
            )}
          </NavLink>
        </nav>
      </aside>
      <div className="flex min-h-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b px-4">
          <div className="text-sm text-muted-foreground">Signed in</div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-2">
                <span className="max-w-[180px] truncate">{user.email}</span>
                <span className={cn("rounded px-1.5 py-0.5 text-xs font-medium", roleBadgeClass(user.role))}>
                  {user.role}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>Account</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={() => {
                  logout.mutate();
                }}
                disabled={logout.isPending}
              >
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>
        <main className="flex-1 space-y-6 p-6">{children}</main>
      </div>
    </div>
  );
}

function BootstrapSkeleton() {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="flex h-14 items-center border-b px-4">
        <Skeleton className="h-6 w-32" />
      </div>
      <div className="space-y-4 p-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32 w-full max-w-xl" />
      </div>
    </div>
  );
}

export function ProtectedLayout() {
  const { data, isPending, isError } = useAuthMe();
  const location = useLocation();

  if (isPending) {
    return <BootstrapSkeleton />;
  }

  if (isError || !data?.user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return (
    <AppShell user={data.user}>
      <Outlet />
    </AppShell>
  );
}
