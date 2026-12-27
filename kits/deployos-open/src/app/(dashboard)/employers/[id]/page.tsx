"use client";

import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import Link from "next/link";
import { ArrowLeft, Building2, Briefcase, Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate } from "@/lib/utils";

const accreditationColors: Record<string, "success" | "warning" | "critical" | "secondary"> = {
  active: "success",
  pending: "warning",
  expired: "critical",
  suspended: "critical",
  revoked: "critical",
};

const jobStatusColors: Record<string, "default" | "success" | "warning" | "critical" | "secondary"> = {
  draft: "secondary",
  approved: "default",
  recruiting: "warning",
  filled: "success",
  closed: "secondary",
  cancelled: "critical",
};

export default function EmployerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const trpc = useTRPC();

  const { data: employer, isLoading } = useQuery(
    trpc.employers.getById.queryOptions({ id })
  );
  const { data: jobOrderData } = useQuery(
    trpc.jobOrders.list.queryOptions({ employerId: id, page: 1, pageSize: 50 })
  );

  if (isLoading) {
    return <div className="flex items-center justify-center h-64 text-muted-foreground">Loading...</div>;
  }

  if (!employer) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-2">
        <p className="text-muted-foreground">Employer not found</p>
        <Button variant="outline" asChild><Link href="/employers">Back</Link></Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/employers"><ArrowLeft className="h-5 w-5" /></Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold">{employer.companyName}</h1>
            <div className="flex items-center gap-2 mt-1">
              <Badge variant={accreditationColors[employer.accreditationStatus] ?? "secondary"}>
                {employer.accreditationStatus}
              </Badge>
              <span className="text-xs text-muted-foreground">{employer.country}</span>
            </div>
          </div>
        </div>
        <Button variant="outline">
          <Edit className="h-4 w-4 mr-2" /> Edit
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" /> Company Details
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div><dt className="text-muted-foreground">Country</dt><dd className="font-medium">{employer.country}</dd></div>
              <div><dt className="text-muted-foreground">Industry</dt><dd className="font-medium">{employer.industry || "—"}</dd></div>
              <div><dt className="text-muted-foreground">Contact</dt><dd className="font-medium">{employer.contactName || "—"}</dd></div>
              <div><dt className="text-muted-foreground">Email</dt><dd className="font-medium">{employer.contactEmail || "—"}</dd></div>
              <div><dt className="text-muted-foreground">Phone</dt><dd className="font-medium">{employer.contactPhone || "—"}</dd></div>
              <div><dt className="text-muted-foreground">Address</dt><dd className="font-medium">{employer.address || "—"}</dd></div>
              <div><dt className="text-muted-foreground">Accreditation #</dt><dd className="font-medium">{employer.accreditationNumber || "—"}</dd></div>
              <div><dt className="text-muted-foreground">Accreditation Expiry</dt><dd className="font-medium">{employer.accreditationExpiry ? formatDate(employer.accreditationExpiry) : "—"}</dd></div>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Summary</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Job Orders</span><span className="font-bold">{jobOrderData?.total ?? 0}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Added</span><span>{formatDate(employer.createdAt)}</span></div>
            {employer.notes && <div><p className="text-muted-foreground mb-1">Notes</p><p>{employer.notes}</p></div>}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Briefcase className="h-5 w-5" /> Job Orders
            </CardTitle>
            <Button variant="outline" size="sm" asChild>
              <Link href={`/job-orders?employerId=${id}`}>
                View All
              </Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {!jobOrderData || jobOrderData.jobOrders.length === 0 ? (
            <p className="text-center py-4 text-muted-foreground text-sm">No job orders yet</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Country</TableHead>
                  <TableHead>Positions</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobOrderData.jobOrders.map((item) => (
                  <TableRow key={item.jobOrder.id}>
                    <TableCell>
                      <Link href={`/job-orders/${item.jobOrder.id}`} className="font-medium hover:underline">
                        {item.jobOrder.title}
                      </Link>
                    </TableCell>
                    <TableCell>{item.jobOrder.country}</TableCell>
                    <TableCell>{item.jobOrder.filledCount}/{item.jobOrder.positionCount}</TableCell>
                    <TableCell>
                      <Badge variant={jobStatusColors[item.jobOrder.status] ?? "secondary"}>
                        {item.jobOrder.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
