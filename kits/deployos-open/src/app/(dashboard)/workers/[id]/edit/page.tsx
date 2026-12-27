"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import Link from "next/link";
import { ArrowLeft, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card";

export default function EditWorkerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const { data: worker, isLoading } = useQuery(
    trpc.workers.getById.queryOptions({ id })
  );

  const updateWorker = useMutation(
    trpc.workers.update.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: trpc.workers.getById.queryKey({ id }) });
        queryClient.invalidateQueries({ queryKey: trpc.workers.list.queryKey() });
        router.push(`/workers/${id}`);
      },
      onError: (err) => setError(err.message),
    })
  );

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);

    const skillsRaw = (fd.get("skills") as string) || "";
    const languagesRaw = (fd.get("languages") as string) || "";
    const destinationsRaw = (fd.get("destinations") as string) || "";

    updateWorker.mutate({
      id,
      data: {
        firstName: fd.get("firstName") as string,
        lastName: fd.get("lastName") as string,
        middleName: (fd.get("middleName") as string) || undefined,
        email: (fd.get("email") as string) || undefined,
        phone: (fd.get("phone") as string) || undefined,
        dateOfBirth: (fd.get("dateOfBirth") as string) || undefined,
        gender: (fd.get("gender") as string) || undefined,
        nationality: (fd.get("nationality") as string) || undefined,
        address: (fd.get("address") as string) || undefined,
        passportNumber: (fd.get("passportNumber") as string) || undefined,
        passportExpiry: (fd.get("passportExpiry") as string) || undefined,
        skills: skillsRaw ? skillsRaw.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
        languagesSpoken: languagesRaw ? languagesRaw.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
        destinationPreferences: destinationsRaw ? destinationsRaw.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
        salaryExpectation: fd.get("salaryExpectation") ? Number(fd.get("salaryExpectation")) : undefined,
        salaryCurrency: (fd.get("salaryCurrency") as string) || undefined,
        status: (fd.get("status") as "applicant" | "screened" | "selected" | "processing" | "deployed" | "active" | "returned" | "blacklisted") || undefined,
        notes: (fd.get("notes") as string) || undefined,
      },
    });
  };

  if (isLoading) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground">Loading...</div>;
  }

  if (!worker) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-2">
        <p className="text-muted-foreground">Worker not found</p>
        <Button variant="outline" asChild><Link href="/workers">Back to Workers</Link></Button>
      </div>
    );
  }

  const skills = (worker.skills as string[]) || [];
  const languages = (worker.languagesSpoken as string[]) || [];
  const destinations = (worker.destinationPreferences as string[]) || [];

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href={`/workers/${id}`}><ArrowLeft className="h-5 w-5" /></Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold">Edit Worker</h1>
          <p className="text-sm text-muted-foreground">
            {worker.firstName} {worker.lastName}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Personal Information</CardTitle>
            <CardDescription>Basic details about the worker</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium">First Name <span className="text-red-500">*</span></label>
                <Input name="firstName" required defaultValue={worker.firstName} />
              </div>
              <div>
                <label className="text-sm font-medium">Middle Name</label>
                <Input name="middleName" defaultValue={worker.middleName ?? ""} />
              </div>
              <div>
                <label className="text-sm font-medium">Last Name <span className="text-red-500">*</span></label>
                <Input name="lastName" required defaultValue={worker.lastName} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Email</label>
                <Input name="email" type="email" defaultValue={worker.email ?? ""} />
              </div>
              <div>
                <label className="text-sm font-medium">Phone</label>
                <Input name="phone" defaultValue={worker.phone ?? ""} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium">Date of Birth</label>
                <Input name="dateOfBirth" type="date" defaultValue={worker.dateOfBirth ?? ""} />
              </div>
              <div>
                <label className="text-sm font-medium">Gender</label>
                <select name="gender" defaultValue={worker.gender ?? ""} className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm">
                  <option value="">Select...</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium">Nationality</label>
                <Input name="nationality" defaultValue={worker.nationality ?? ""} />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Address</label>
              <Input name="address" defaultValue={worker.address ?? ""} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Passport Details</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Passport Number</label>
                <Input name="passportNumber" defaultValue={worker.passportNumber ?? ""} />
              </div>
              <div>
                <label className="text-sm font-medium">Passport Expiry</label>
                <Input name="passportExpiry" type="date" defaultValue={worker.passportExpiry ?? ""} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Status</CardTitle>
          </CardHeader>
          <CardContent>
            <select name="status" defaultValue={worker.status} className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm">
              <option value="applicant">Applicant</option>
              <option value="screened">Screened</option>
              <option value="selected">Selected</option>
              <option value="processing">Processing</option>
              <option value="deployed">Deployed</option>
              <option value="active">Active</option>
              <option value="returned">Returned</option>
              <option value="blacklisted">Blacklisted</option>
            </select>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Skills & Preferences</CardTitle>
            <CardDescription>Comma-separated values</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium">Skills</label>
              <Input name="skills" defaultValue={skills.join(", ")} placeholder="Welding, Plumbing, Electrical" />
            </div>
            <div>
              <label className="text-sm font-medium">Languages Spoken</label>
              <Input name="languages" defaultValue={languages.join(", ")} placeholder="Filipino, English, Arabic" />
            </div>
            <div>
              <label className="text-sm font-medium">Destination Preferences</label>
              <Input name="destinations" defaultValue={destinations.join(", ")} placeholder="Saudi Arabia, UAE, Japan" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Salary Expectation</label>
                <Input name="salaryExpectation" type="number" defaultValue={worker.salaryExpectation ?? ""} />
              </div>
              <div>
                <label className="text-sm font-medium">Currency</label>
                <select name="salaryCurrency" defaultValue={worker.salaryCurrency ?? "PHP"} className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm">
                  <option value="PHP">PHP</option>
                  <option value="USD">USD</option>
                  <option value="SAR">SAR</option>
                  <option value="AED">AED</option>
                </select>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Notes</label>
              <textarea
                name="notes"
                defaultValue={worker.notes ?? ""}
                className="flex min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground"
                placeholder="Additional notes..."
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Button variant="outline" asChild><Link href={`/workers/${id}`}>Cancel</Link></Button>
          <Button type="submit" disabled={updateWorker.isPending}>
            <Save className="h-4 w-4 mr-2" />
            {updateWorker.isPending ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </form>
    </div>
  );
}
