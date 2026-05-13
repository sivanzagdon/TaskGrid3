import { zodResolver } from "@hookform/resolvers/zod";
import * as React from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthMe } from "@/hooks/useAuthMe";
import { useCustomers } from "@/hooks/useCustomers";
import { isForbidden, useCreateServiceRequest } from "@/hooks/useServiceRequests";
import { useTechnicians } from "@/hooks/useTechnicians";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";
import { type ServiceRequestCreateValues, serviceRequestCreateSchema } from "@/schemas/serviceRequest";

const selectClass = cn(
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm",
  "ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
);

const textareaClass = cn(
  "flex min-h-[100px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm",
  "ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
);

export function ServiceRequestFormPage() {
  const navigate = useNavigate();
  const { data: me } = useAuthMe();
  const { data: customersData, isPending: custPending, isError: custError, refetch: refetchCust } = useCustomers();
  const { data: techData } = useTechnicians(me?.user.role === "ADMIN" || me?.user.role === "MANAGER");
  const create = useCreateServiceRequest();

  const canManage = me?.user.role === "ADMIN" || me?.user.role === "MANAGER";

  if (me && !canManage) {
    return <Navigate to="/service-requests" replace />;
  }

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm<ServiceRequestCreateValues>({
    resolver: zodResolver(serviceRequestCreateSchema),
    defaultValues: {
      customerId: "",
      title: "",
      description: "",
      priority: "NORMAL",
      assignedUserId: "",
    },
  });

  const customerId = watch("customerId");

  React.useEffect(() => {
    const first = customersData?.customers[0]?.id;
    if (first && !customerId) {
      setValue("customerId", first, { shouldValidate: true });
    }
  }, [customersData, customerId, setValue]);

  const serverMessage =
    create.error instanceof ApiError ? create.error.message : create.error instanceof Error ? create.error.message : null;

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">New service request</h1>
          <p className="text-muted-foreground">Link a job to a customer and optional technician.</p>
        </div>
        <Button variant="outline" asChild>
          <Link to="/service-requests">Cancel</Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
          <CardDescription>Priority defaults to normal; assignment is optional.</CardDescription>
        </CardHeader>
        <CardContent>
          {custPending ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : custError ? (
            <div className="rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm">
              <p className="font-medium text-destructive">Could not load customers</p>
              <Button variant="outline" size="sm" className="mt-3" type="button" onClick={() => void refetchCust()}>
                Retry
              </Button>
            </div>
          ) : !customersData?.customers.length ? (
            <p className="text-sm text-muted-foreground">
              Add a customer first, then return here.{" "}
              <Link to="/customers/new" className="text-primary underline">
                New customer
              </Link>
            </p>
          ) : (
            <form
              className="space-y-4"
              onSubmit={handleSubmit((values) => {
                const assigned =
                  values.assignedUserId && values.assignedUserId.length > 0 ? values.assignedUserId : undefined;
                create.mutate(
                  {
                    customerId: values.customerId,
                    title: values.title,
                    description: values.description || undefined,
                    priority: values.priority,
                    ...(assigned ? { assignedUserId: assigned } : {}),
                  },
                  {
                    onSuccess: (res) => navigate(`/service-requests/${res.serviceRequest.id}`),
                  },
                );
              })}
            >
              <div className="space-y-2">
                <Label htmlFor="customerId">Customer</Label>
                <select id="customerId" className={selectClass} {...register("customerId")}>
                  {customersData.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {errors.customerId && <p className="text-sm text-destructive">{errors.customerId.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Input id="title" {...register("title")} />
                {errors.title && <p className="text-sm text-destructive">{errors.title.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <textarea id="description" className={textareaClass} {...register("description")} />
                {errors.description && <p className="text-sm text-destructive">{errors.description.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="priority">Priority</Label>
                <select id="priority" className={selectClass} {...register("priority")}>
                  <option value="LOW">Low</option>
                  <option value="NORMAL">Normal</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
                {errors.priority && <p className="text-sm text-destructive">{errors.priority.message}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="assignedUserId">Assign technician</Label>
                <select id="assignedUserId" className={selectClass} {...register("assignedUserId")}>
                  <option value="">Unassigned</option>
                  {techData?.technicians.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.email}
                    </option>
                  ))}
                </select>
                {errors.assignedUserId && <p className="text-sm text-destructive">{errors.assignedUserId.message}</p>}
              </div>

              {serverMessage && (
                <p className="text-sm text-destructive">
                  {isForbidden(create.error) ? "You do not have permission to create requests." : serverMessage}
                </p>
              )}

              <Button type="submit" disabled={create.isPending}>
                {create.isPending ? "Creating…" : "Create request"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
