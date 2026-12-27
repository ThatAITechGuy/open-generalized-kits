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

export default function NewWorkerPage() {
  const router = useRouter();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const createWorker = useMutation(
    trpc.workers.create.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: trpc.workers.list.queryKey() });
        queryClient.invalidateQueries({ queryKey: trpc.workers.getStats.queryKey() });
        router.push("/workers");
      },
      onError: (err) => {
        setError(err.message);
      },
    })
  );

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const formData = new FormData(e.currentTarget);

    const skillsRaw = (formData.get("skills") as string) || "";
    const languagesRaw = (formData.get("languages") as string) || "";
    const destinationsRaw = (formData.get("destinations") as string) || "";

    createWorker.mutate({
      firstName: formData.get("firstName") as string,
      lastName: formData.get("lastName") as string,
      middleName: (formData.get("middleName") as string) || undefined,
      email: (formData.get("email") as string) || undefined,
      phone: (formData.get("phone") as string) || undefined,
      dateOfBirth: (formData.get("dateOfBirth") as string) || undefined,
      gender: (formData.get("gender") as string) || undefined,
      nationality: (formData.get("nationality") as string) || undefined,
      address: (formData.get("address") as string) || undefined,
      passportNumber: (formData.get("passportNumber") as string) || undefined,
      passportExpiry: (formData.get("passportExpiry") as string) || undefined,
      skills: skillsRaw
        ? skillsRaw.split(",").map((s) => s.trim()).filter(Boolean)
        : undefined,
      languagesSpoken: languagesRaw
        ? languagesRaw.split(",").map((s) => s.trim()).filter(Boolean)
        : undefined,
      destinationPreferences: destinationsRaw
        ? destinationsRaw.split(",").map((s) => s.trim()).filter(Boolean)
        : undefined,
      salaryExpectation: formData.get("salaryExpectation")
        ? Number(formData.get("salaryExpectation"))
        : undefined,
      salaryCurrency: (formData.get("salaryCurrency") as string) || undefined,
      notes: (formData.get("notes") as string) || undefined,
    });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/workers">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold">Add New Worker</h1>
          <p className="text-sm text-muted-foreground">
            Register a new worker in your agency database
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200">
          {error}
        </div>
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
                <label className="text-sm font-medium">
                  First Name <span className="text-red-500">*</span>
                </label>
                <Input name="firstName" required placeholder="Juan" />
              </div>
              <div>
                <label className="text-sm font-medium">Middle Name</label>
                <Input name="middleName" placeholder="Santos" />
              </div>
              <div>
                <label className="text-sm font-medium">
                  Last Name <span className="text-red-500">*</span>
                </label>
                <Input name="lastName" required placeholder="Dela Cruz" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Email</label>
                <Input name="email" type="email" placeholder="juan@email.com" />
              </div>
              <div>
                <label className="text-sm font-medium">Phone</label>
                <Input name="phone" placeholder="+63 9XX XXX XXXX" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium">Date of Birth</label>
                <Input name="dateOfBirth" type="date" />
              </div>
              <div>
                <label className="text-sm font-medium">Gender</label>
                <select
                  name="gender"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
                >
                  <option value="">Select...</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </div>
              <div>
                <label className="text-sm font-medium">Nationality</label>
                <Input name="nationality" defaultValue="Filipino" />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Address</label>
              <Input name="address" placeholder="Full address" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Passport Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Passport Number</label>
                <Input name="passportNumber" placeholder="P1234567A" />
              </div>
              <div>
                <label className="text-sm font-medium">Passport Expiry</label>
                <Input name="passportExpiry" type="date" />
              </div>
            </div>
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
              <Input name="skills" placeholder="Welding, Plumbing, Electrical" />
            </div>
            <div>
              <label className="text-sm font-medium">Languages Spoken</label>
              <Input name="languages" placeholder="Filipino, English, Arabic" />
            </div>
            <div>
              <label className="text-sm font-medium">Destination Preferences</label>
              <Input name="destinations" placeholder="Saudi Arabia, UAE, Japan" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Salary Expectation</label>
                <Input name="salaryExpectation" type="number" placeholder="50000" />
              </div>
              <div>
                <label className="text-sm font-medium">Currency</label>
                <select
                  name="salaryCurrency"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
                >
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
                className="flex min-h-[80px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground"
                placeholder="Additional notes about this worker..."
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Button variant="outline" asChild>
            <Link href="/workers">Cancel</Link>
          </Button>
          <Button type="submit" disabled={createWorker.isPending}>
            <Save className="h-4 w-4 mr-2" />
            {createWorker.isPending ? "Saving..." : "Save Worker"}
          </Button>
        </div>
      </form>
    </div>
  );
}
