"use client";

import { use, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import Link from "next/link";
import {
  ArrowLeft,
  FileText,
  User,
  Briefcase,
  Edit,
  Upload,
  Trash2,
  MapPin,
  Languages,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate, daysUntil, getExpiryStatus } from "@/lib/utils";
import { UploadDocumentDialog } from "@/components/documents/upload-dialog";

const statusColors: Record<string, "default" | "success" | "warning" | "critical" | "secondary"> = {
  applicant: "secondary",
  screened: "default",
  selected: "default",
  processing: "warning",
  deployed: "success",
  active: "success",
  returned: "secondary",
  blacklisted: "critical",
  pending: "secondary",
  uploaded: "default",
  verified: "success",
  expired: "critical",
  rejected: "critical",
};

export default function WorkerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [uploadOpen, setUploadOpen] = useState(false);

  const { data: worker, isLoading } = useQuery(
    trpc.workers.getById.queryOptions({ id })
  );
  const { data: docs } = useQuery(
    trpc.documents.listByWorker.queryOptions({ workerId: id })
  );

  const deleteDoc = useMutation(
    trpc.documents.delete.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: trpc.documents.listByWorker.queryKey({ workerId: id }),
        });
      },
    })
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        Loading worker...
      </div>
    );
  }

  if (!worker) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-2">
        <p className="text-muted-foreground">Worker not found</p>
        <Button variant="outline" asChild>
          <Link href="/workers">Back to Workers</Link>
        </Button>
      </div>
    );
  }

  const skills = (worker.skills as string[]) || [];
  const languages = (worker.languagesSpoken as string[]) || [];
  const destinations = (worker.destinationPreferences as string[]) || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/workers">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold">
              {worker.firstName} {worker.middleName ? `${worker.middleName} ` : ""}
              {worker.lastName}
            </h1>
            <div className="flex items-center gap-2 mt-1">
              <Badge variant={statusColors[worker.status] ?? "secondary"}>
                {worker.status}
              </Badge>
              <span className="text-xs text-muted-foreground">
                Added {formatDate(worker.createdAt)}
              </span>
            </div>
          </div>
        </div>
        <Button variant="outline" asChild>
          <Link href={`/workers/${id}/edit`}>
            <Edit className="h-4 w-4 mr-2" />
            Edit
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Personal Info */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Personal Information
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Email</dt>
                <dd className="font-medium">{worker.email || "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Phone</dt>
                <dd className="font-medium">{worker.phone || "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Date of Birth</dt>
                <dd className="font-medium">{worker.dateOfBirth ? formatDate(worker.dateOfBirth) : "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Gender</dt>
                <dd className="font-medium capitalize">{worker.gender || "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Nationality</dt>
                <dd className="font-medium">{worker.nationality || "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Address</dt>
                <dd className="font-medium">{worker.address || "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Passport #</dt>
                <dd className="font-medium">{worker.passportNumber || "—"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Passport Expiry</dt>
                <dd className="font-medium">
                  {worker.passportExpiry ? formatDate(worker.passportExpiry) : "—"}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        {/* Skills & Preferences */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Skills & Preferences</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {skills.length > 0 && (
              <div>
                <p className="text-xs text-muted-foreground flex items-center gap-1 mb-1">
                  <Wrench className="h-3 w-3" /> Skills
                </p>
                <div className="flex flex-wrap gap-1">
                  {skills.map((s) => (
                    <Badge key={s} variant="outline" className="text-xs">
                      {s}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
            {languages.length > 0 && (
              <div>
                <p className="text-xs text-muted-foreground flex items-center gap-1 mb-1">
                  <Languages className="h-3 w-3" /> Languages
                </p>
                <div className="flex flex-wrap gap-1">
                  {languages.map((l) => (
                    <Badge key={l} variant="outline" className="text-xs">
                      {l}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
            {destinations.length > 0 && (
              <div>
                <p className="text-xs text-muted-foreground flex items-center gap-1 mb-1">
                  <MapPin className="h-3 w-3" /> Destinations
                </p>
                <div className="flex flex-wrap gap-1">
                  {destinations.map((d) => (
                    <Badge key={d} variant="outline" className="text-xs">
                      {d}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
            {worker.salaryExpectation && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Salary Expectation</p>
                <p className="font-medium text-sm">
                  {worker.salaryCurrency ?? "PHP"}{" "}
                  {worker.salaryExpectation.toLocaleString()}
                </p>
              </div>
            )}
            {worker.notes && (
              <div>
                <p className="text-xs text-muted-foreground mb-1">Notes</p>
                <p className="text-sm">{worker.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Documents */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Documents ({docs?.length ?? 0})
            </CardTitle>
            <Button variant="outline" size="sm" onClick={() => setUploadOpen(true)}>
              <Upload className="h-4 w-4 mr-2" />
              Upload Document
            </Button>
          </div>
          <CardDescription>
            Track and manage all required documents for this worker
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!docs || docs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No documents uploaded yet</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Document</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Issue Date</TableHead>
                  <TableHead>Expiry Date</TableHead>
                  <TableHead>Days Left</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {docs.map((doc) => {
                  const days = daysUntil(doc.expiryDate);
                  const expiryStatus = getExpiryStatus(days);
                  return (
                    <TableRow key={doc.id}>
                      <TableCell className="font-medium">{doc.name}</TableCell>
                      <TableCell className="text-muted-foreground">{doc.type}</TableCell>
                      <TableCell>
                        <Badge variant={statusColors[doc.status] ?? "secondary"}>
                          {doc.status}
                        </Badge>
                      </TableCell>
                      <TableCell>{formatDate(doc.issueDate)}</TableCell>
                      <TableCell>{formatDate(doc.expiryDate)}</TableCell>
                      <TableCell>
                        {days !== null ? (
                          <Badge
                            variant={
                              expiryStatus === "expired" || expiryStatus === "critical"
                                ? "critical"
                                : expiryStatus === "warning"
                                  ? "warning"
                                  : "success"
                            }
                          >
                            {days <= 0 ? "Expired" : `${days}d`}
                          </Badge>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-red-500 hover:text-red-700"
                          onClick={() => deleteDoc.mutate({ id: doc.id })}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <UploadDocumentDialog
        workerId={id}
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
      />
    </div>
  );
}
