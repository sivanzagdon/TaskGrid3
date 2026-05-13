import { zodResolver } from "@hookform/resolvers/zod";
import * as React from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthMe } from "@/hooks/useAuthMe";
import { isForbidden, useCreateCustomer, useCustomer, useUpdateCustomer } from "@/hooks/useCustomers";
import { ApiError } from "@/lib/api";
import { type CustomerFormValues, customerFormSchema } from "@/schemas/customer";

export function CustomerFormPage() {
  const { id: editId } = useParams();
  const isEdit = Boolean(editId);
  const navigate = useNavigate();
  const { data: me } = useAuthMe();
  const { data, isPending, isError, error, refetch } = useCustomer(isEdit ? editId : undefined);
  const create = useCreateCustomer();
  const update = useUpdateCustomer();

  const canManage = me?.user.role === "ADMIN" || me?.user.role === "MANAGER";

  if (me && !canManage) {
    return <Navigate to="/customers" replace />;
  }

  const customer = data?.customer;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: { name: "", email: "", phone: "" },
  });

  React.useEffect(() => {
    if (customer) {
      reset({
        name: customer.name,
        email: customer.email ?? "",
        phone: customer.phone ?? "",
      });
    }
  }, [customer, reset]);

  const mutationError = create.error ?? update.error;
  const serverMessage =
    mutationError instanceof ApiError ? mutationError.message : mutationError instanceof Error ? mutationError.message : null;

  if (isEdit && isPending && !customer) {
    return (
      <div className="mx-auto max-w-lg space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (isEdit && isError) {
    const msg = error instanceof ApiError ? error.message : "Could not load customer.";
    return (
      <div className="mx-auto max-w-lg space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Customer not available</CardTitle>
            <CardDescription>{msg}</CardDescription>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => void refetch()}>
              Retry
            </Button>
            <Button type="button" variant="ghost" asChild>
              <Link to="/customers">Back to list</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{isEdit ? "Edit customer" : "New customer"}</h1>
          <p className="text-muted-foreground">
            {isEdit ? "Update contact details for this customer." : "Add a customer to the directory."}
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link to="/customers">Cancel</Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
          <CardDescription>Fields marked implicitly required are validated before save.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            onSubmit={handleSubmit((values) => {
              if (isEdit && editId) {
                update.mutate(
                  {
                    id: editId,
                    body: {
                      name: values.name,
                      email: values.email,
                      phone: values.phone,
                    },
                  },
                  {
                    onSuccess: () => navigate("/customers"),
                  },
                );
              } else {
                create.mutate(
                  {
                    name: values.name,
                    email: values.email,
                    phone: values.phone,
                  },
                  {
                    onSuccess: () => navigate("/customers"),
                  },
                );
              }
            })}
          >
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" autoComplete="organization" {...register("name")} />
              {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" {...register("email")} />
              {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" autoComplete="tel" {...register("phone")} />
              {errors.phone && <p className="text-sm text-destructive">{errors.phone.message}</p>}
            </div>

            {serverMessage && (
              <p className="text-sm text-destructive">
                {isForbidden(mutationError)
                  ? "You do not have permission to change customers."
                  : serverMessage}
              </p>
            )}

            <Button type="submit" disabled={create.isPending || update.isPending}>
              {create.isPending || update.isPending ? "Saving…" : isEdit ? "Save changes" : "Create customer"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
