"use client";

import { useState } from "react";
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

const countries = [
  "Saudi Arabia", "United Arab Emirates", "Qatar", "Kuwait", "Bahrain",
  "Oman", "Japan", "South Korea", "Hong Kong", "Singapore", "Canada",
  "United Kingdom", "Australia", "Other",
];

export default function NewJobOrderPage() {
  const router = useRouter();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const { data: employerData } = useQuery(
    trpc.employers.list.queryOptions({ page: 1, pageSize: 100 })
  );

  const createJobOrder = useMutation(
    trpc.jobOrders.create.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: trpc.jobOrders.list.queryKey() });
        router.push("/job-orders");
      },
      onError: (err) => setError(err.message),
    })
  );

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);

    const skillsRaw = (fd.get("requiredSkills") as string) || "";
    const certsRaw = (fd.get("requiredCertifications") as string) || "";

    createJobOrder.mutate({
      employerId: fd.get("employerId") as string,
      title: fd.get("title") as string,
      description: (fd.get("description") as string) || undefined,
      country: fd.get("country") as string,
      positionCount: Number(fd.get("positionCount")) || 1,
      salaryMin: fd.get("salaryMin") ? Number(fd.get("salaryMin")) : undefined,
      salaryMax: fd.get("salaryMax") ? Number(fd.get("salaryMax")) : undefined,
      salaryCurrency: (fd.get("salaryCurrency") as string) || undefined,
      requiredSkills: skillsRaw ? skillsRaw.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
      requiredCertifications: certsRaw ? certsRaw.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
      requiredExperienceYears: fd.get("requiredExperienceYears")
        ? Number(fd.get("requiredExperienceYears"))
        : undefined,
      deadline: (fd.get("deadline") as string) || undefined,
      notes: (fd.get("notes") as string) || undefined,
    });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/job-orders"><ArrowLeft className="h-5 w-5" /></Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold">New Job Order</h1>
          <p className="text-sm text-muted-foreground">Create a new job order from an employer</p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Job Details</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium">Employer <span className="text-red-500">*</span></label>
              <select name="employerId" required className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm">
                <option value="">Select employer...</option>
                {employerData?.employers.map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.companyName} ({emp.country})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">Title <span className="text-red-500">*</span></label>
              <Input name="title" required placeholder="e.g. Welder - Petrochemical Plant" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Destination Country <span className="text-red-500">*</span></label>
                <select name="country" required className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm">
                  <option value="">Select...</option>
                  {countries.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium">Positions Needed</label>
                <Input name="positionCount" type="number" min="1" defaultValue="1" />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Description</label>
              <textarea
                name="description"
                className="flex min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground"
                placeholder="Job description and details..."
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Requirements</CardTitle>
            <CardDescription>Skills and qualifications needed</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium">Required Skills (comma-separated)</label>
              <Input name="requiredSkills" placeholder="Welding, SMAW, GTAW" />
            </div>
            <div>
              <label className="text-sm font-medium">Required Certifications (comma-separated)</label>
              <Input name="requiredCertifications" placeholder="TESDA NC II, AWS Certification" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Min Experience (years)</label>
                <Input name="requiredExperienceYears" type="number" min="0" placeholder="2" />
              </div>
              <div>
                <label className="text-sm font-medium">Deadline</label>
                <Input name="deadline" type="date" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Compensation</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium">Salary Min</label>
                <Input name="salaryMin" type="number" placeholder="1500" />
              </div>
              <div>
                <label className="text-sm font-medium">Salary Max</label>
                <Input name="salaryMax" type="number" placeholder="2500" />
              </div>
              <div>
                <label className="text-sm font-medium">Currency</label>
                <select name="salaryCurrency" className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm">
                  <option value="USD">USD</option>
                  <option value="SAR">SAR</option>
                  <option value="AED">AED</option>
                  <option value="QAR">QAR</option>
                  <option value="JPY">JPY</option>
                  <option value="CAD">CAD</option>
                  <option value="HKD">HKD</option>
                </select>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Notes</label>
              <textarea
                name="notes"
                className="flex min-h-[60px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground"
                placeholder="Additional notes..."
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Button variant="outline" asChild><Link href="/job-orders">Cancel</Link></Button>
          <Button type="submit" disabled={createJobOrder.isPending}>
            <Save className="h-4 w-4 mr-2" />
            {createJobOrder.isPending ? "Creating..." : "Create Job Order"}
          </Button>
        </div>
      </form>
    </div>
  );
}
