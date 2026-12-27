"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import Link from "next/link";
import { ArrowLeft, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const countries = [
  "Saudi Arabia", "United Arab Emirates", "Qatar", "Kuwait", "Bahrain",
  "Oman", "Japan", "South Korea", "Hong Kong", "Singapore", "Canada",
  "United Kingdom", "Australia", "Other",
];

const industries = [
  "Construction", "Healthcare", "Hospitality", "Manufacturing",
  "Domestic Work", "Oil & Gas", "IT & Technology", "Transportation",
  "Agriculture", "Retail", "Education", "Other",
];

export default function NewEmployerPage() {
  const router = useRouter();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const createEmployer = useMutation(
    trpc.employers.create.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: trpc.employers.list.queryKey() });
        router.push("/employers");
      },
      onError: (err) => setError(err.message),
    })
  );

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);

    createEmployer.mutate({
      companyName: fd.get("companyName") as string,
      country: fd.get("country") as string,
      industry: (fd.get("industry") as string) || undefined,
      contactName: (fd.get("contactName") as string) || undefined,
      contactEmail: (fd.get("contactEmail") as string) || undefined,
      contactPhone: (fd.get("contactPhone") as string) || undefined,
      address: (fd.get("address") as string) || undefined,
      accreditationNumber: (fd.get("accreditationNumber") as string) || undefined,
      accreditationExpiry: (fd.get("accreditationExpiry") as string) || undefined,
      notes: (fd.get("notes") as string) || undefined,
    });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/employers">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold">Add New Employer</h1>
          <p className="text-sm text-muted-foreground">Register a new employer / principal</p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Company Details</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium">Company Name <span className="text-red-500">*</span></label>
              <Input name="companyName" required placeholder="Al Rajhi Group" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Country <span className="text-red-500">*</span></label>
                <select name="country" required className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm">
                  <option value="">Select country...</option>
                  {countries.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="text-sm font-medium">Industry</label>
                <select name="industry" className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm">
                  <option value="">Select industry...</option>
                  {industries.map((i) => <option key={i} value={i}>{i}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Address</label>
              <Input name="address" placeholder="Company address" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Contact Person</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium">Contact Name</label>
              <Input name="contactName" placeholder="Ahmed Al-Rashid" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Email</label>
                <Input name="contactEmail" type="email" placeholder="contact@company.com" />
              </div>
              <div>
                <label className="text-sm font-medium">Phone</label>
                <Input name="contactPhone" placeholder="+966 XXX XXX XXXX" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Accreditation</CardTitle>
            <CardDescription>Government accreditation status</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Accreditation Number</label>
                <Input name="accreditationNumber" placeholder="POEA-XXX-XXXX" />
              </div>
              <div>
                <label className="text-sm font-medium">Expiry Date</label>
                <Input name="accreditationExpiry" type="date" />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Notes</label>
              <textarea
                name="notes"
                className="flex min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground"
                placeholder="Additional notes..."
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Button variant="outline" asChild><Link href="/employers">Cancel</Link></Button>
          <Button type="submit" disabled={createEmployer.isPending}>
            <Save className="h-4 w-4 mr-2" />
            {createEmployer.isPending ? "Saving..." : "Save Employer"}
          </Button>
        </div>
      </form>
    </div>
  );
}
