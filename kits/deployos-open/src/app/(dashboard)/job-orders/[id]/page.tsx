"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import Link from "next/link";
import {
  ArrowLeft, Briefcase, Building2, MapPin, Users, Calendar,
  DollarSign, Edit, Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card";
import { formatDate, formatCurrency } from "@/lib/utils";

const statusColors: Record<string, "default" | "success" | "warning" | "critical" | "secondary"> = {
  draft: "secondary",
  approved: "default",
  recruiting: "warning",
  filled: "success",
  closed: "secondary",
  cancelled: "critical",
};

type JobOrderStatus = "draft" | "approved" | "recruiting" | "filled" | "closed" | "cancelled";

export default function JobOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [showStatusSelect, setShowStatusSelect] = useState(false);

  const { data, isLoading } = useQuery(
    trpc.jobOrders.getById.queryOptions({ id })
  );

  const updateStatus = useMutation(
    trpc.jobOrders.update.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: trpc.jobOrders.getById.queryKey({ id }) });
        queryClient.invalidateQueries({ queryKey: trpc.jobOrders.list.queryKey() });
        setShowStatusSelect(false);
      },
    })
  );

  const deleteJobOrder = useMutation(
    trpc.jobOrders.delete.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: trpc.jobOrders.list.queryKey() });
        router.push("/job-orders");
      },
    })
  );

  if (isLoading) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground">Loading...</div>;
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-2">
        <p className="text-muted-foreground">Job order not found</p>
        <Button variant="outline" asChild><Link href="/job-orders">Back to Job Orders</Link></Button>
      </div>
    );
  }

  const { jobOrder, employerName, employerCountry } = data;
  const skills = (jobOrder.requiredSkills as string[]) || [];
  const certs = (jobOrder.requiredCertifications as string[]) || [];
  const benefits = (jobOrder.benefits as string[]) || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/job-orders"><ArrowLeft className="h-5 w-5" /></Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{jobOrder.title}</h1>
            <div className="flex items-center gap-2 mt-1">
              <Badge variant={statusColors[jobOrder.status] ?? "secondary"}>
                {jobOrder.status}
              </Badge>
              <span className="text-xs text-muted-foreground">
                Created {formatDate(jobOrder.createdAt)}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowStatusSelect(!showStatusSelect)}
          >
            <Edit className="h-4 w-4 mr-2" />
            Update Status
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-red-500 hover:text-red-700"
            onClick={() => {
              if (confirm("Delete this job order? This cannot be undone.")) {
                deleteJobOrder.mutate({ id });
              }
            }}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Inline status update */}
      {showStatusSelect && (
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <label className="text-sm font-medium">New Status:</label>
            <select
              className="flex h-9 rounded-md border border-input bg-transparent px-3 py-1 text-sm"
              defaultValue={jobOrder.status}
              onChange={(e) => {
                updateStatus.mutate({
                  id,
                  data: { status: e.target.value as JobOrderStatus },
                });
              }}
            >
              <option value="draft">Draft</option>
              <option value="approved">Approved</option>
              <option value="recruiting">Recruiting</option>
              <option value="filled">Filled</option>
              <option value="closed">Closed</option>
              <option value="cancelled">Cancelled</option>
            </select>
            {updateStatus.isPending && (
              <span className="text-xs text-muted-foreground">Saving...</span>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Main info */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Briefcase className="h-5 w-5" /> Job Details
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div>
                <dt className="text-muted-foreground flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5" /> Employer
                </dt>
                <dd className="font-medium">
                  <Link href={`/employers/${jobOrder.employerId}`} className="text-blue-600 hover:underline">
                    {employerName || "—"}
                  </Link>
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> Destination
                </dt>
                <dd className="font-medium">{jobOrder.country}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> Positions
                </dt>
                <dd className="font-medium">
                  {jobOrder.filledCount} / {jobOrder.positionCount} filled
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" /> Deadline
                </dt>
                <dd className="font-medium">{formatDate(jobOrder.deadline) || "—"}</dd>
              </div>
              {(jobOrder.salaryMin || jobOrder.salaryMax) && (
                <div className="col-span-2">
                  <dt className="text-muted-foreground flex items-center gap-1">
                    <DollarSign className="h-3.5 w-3.5" /> Salary Range
                  </dt>
                  <dd className="font-medium">
                    {jobOrder.salaryMin ? formatCurrency(jobOrder.salaryMin, jobOrder.salaryCurrency ?? "USD") : "—"}
                    {" — "}
                    {jobOrder.salaryMax ? formatCurrency(jobOrder.salaryMax, jobOrder.salaryCurrency ?? "USD") : "—"}
                  </dd>
                </div>
              )}
              {jobOrder.requiredExperienceYears && (
                <div>
                  <dt className="text-muted-foreground">Min Experience</dt>
                  <dd className="font-medium">{jobOrder.requiredExperienceYears} years</dd>
                </div>
              )}
              {jobOrder.requiredGender && (
                <div>
                  <dt className="text-muted-foreground">Required Gender</dt>
                  <dd className="font-medium capitalize">{jobOrder.requiredGender}</dd>
                </div>
              )}
              {(jobOrder.ageMin || jobOrder.ageMax) && (
                <div>
                  <dt className="text-muted-foreground">Age Range</dt>
                  <dd className="font-medium">
                    {jobOrder.ageMin ?? "—"} – {jobOrder.ageMax ?? "—"}
                  </dd>
                </div>
              )}
            </dl>

            {jobOrder.description && (
              <div className="mt-6">
                <h3 className="text-sm font-medium text-muted-foreground mb-2">Description</h3>
                <p className="text-sm whitespace-pre-wrap">{jobOrder.description}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Requirements sidebar */}
        <div className="space-y-6">
          {skills.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Required Skills</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-1.5">
                  {skills.map((s) => (
                    <Badge key={s} variant="outline" className="text-xs">{s}</Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {certs.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Required Certifications</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-1.5">
                  {certs.map((c) => (
                    <Badge key={c} variant="outline" className="text-xs">{c}</Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {benefits.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Benefits</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="list-disc list-inside text-sm space-y-1">
                  {benefits.map((b) => <li key={b}>{b}</li>)}
                </ul>
              </CardContent>
            </Card>
          )}

          {jobOrder.notes && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Notes</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm whitespace-pre-wrap">{jobOrder.notes}</p>
              </CardContent>
            </Card>
          )}

          {employerCountry && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Employer Info</CardTitle>
              </CardHeader>
              <CardContent className="text-sm">
                <p className="text-muted-foreground">Country: <span className="font-medium text-foreground">{employerCountry}</span></p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
