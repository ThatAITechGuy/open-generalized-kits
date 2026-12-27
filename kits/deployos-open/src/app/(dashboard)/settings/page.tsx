"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { Settings, Save, CheckCircle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export default function SettingsPage() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: agency, isLoading } = useQuery(trpc.agency.get.queryOptions());

  const updateAgency = useMutation(
    trpc.agency.update.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: trpc.agency.get.queryKey() });
        setSuccess(true);
        setTimeout(() => setSuccess(false), 3000);
      },
      onError: (err) => setError(err.message),
    })
  );

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    const fd = new FormData(e.currentTarget);

    updateAgency.mutate({
      name: fd.get("name") as string,
      licenseNumber: (fd.get("licenseNumber") as string) || undefined,
      email: (fd.get("email") as string) || undefined,
      phone: (fd.get("phone") as string) || undefined,
      address: (fd.get("address") as string) || undefined,
      website: (fd.get("website") as string) || undefined,
    });
  };

  if (isLoading) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground">Loading...</div>;
  }

  const planColors: Record<string, "default" | "success" | "warning"> = {
    trial: "warning",
    starter: "default",
    professional: "success",
    enterprise: "success",
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Settings className="h-6 w-6" /> Settings
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage your agency profile and application settings
        </p>
      </div>

      {success && (
        <div className="p-3 rounded-lg bg-green-50 text-green-700 text-sm border border-green-200 flex items-center gap-2">
          <CheckCircle className="h-4 w-4" /> Settings saved successfully
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200">{error}</div>
      )}

      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>Agency Information</CardTitle>
            <CardDescription>Update your agency details</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium">Agency Name <span className="text-red-500">*</span></label>
              <Input name="name" required defaultValue={agency?.name ?? ""} />
            </div>
            <div>
              <label className="text-sm font-medium">License Number</label>
              <Input name="licenseNumber" placeholder="POEA-xxx-xxx" defaultValue={agency?.licenseNumber ?? ""} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Email</label>
                <Input name="email" type="email" placeholder="agency@email.com" defaultValue={agency?.email ?? ""} />
              </div>
              <div>
                <label className="text-sm font-medium">Phone</label>
                <Input name="phone" placeholder="+63 XXX XXX XXXX" defaultValue={agency?.phone ?? ""} />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Address</label>
              <Input name="address" placeholder="Office address" defaultValue={agency?.address ?? ""} />
            </div>
            <div>
              <label className="text-sm font-medium">Website</label>
              <Input name="website" placeholder="https://youragency.com" defaultValue={agency?.website ?? ""} />
            </div>
            <Button type="submit" disabled={updateAgency.isPending}>
              <Save className="h-4 w-4 mr-2" />
              {updateAgency.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </CardContent>
        </Card>
      </form>

      <Card>
        <CardHeader>
          <CardTitle>Subscription</CardTitle>
          <CardDescription>Your current plan and billing information</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between p-4 rounded-lg bg-blue-50 dark:bg-blue-950">
            <div>
              <div className="flex items-center gap-2">
                <p className="font-medium capitalize">{agency?.subscriptionPlan ?? "trial"} Plan</p>
                <Badge variant={planColors[agency?.subscriptionPlan ?? "trial"] ?? "default"}>
                  {agency?.subscriptionPlan ?? "trial"}
                </Badge>
              </div>
              {agency?.trialEndsAt && (
                <p className="text-sm text-muted-foreground mt-1">
                  Trial ends {formatDate(agency.trialEndsAt)}
                </p>
              )}
              <p className="text-xs text-muted-foreground mt-1">
                Account created {formatDate(agency?.createdAt ?? null)}
              </p>
            </div>
            <Button variant="outline">Upgrade</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
