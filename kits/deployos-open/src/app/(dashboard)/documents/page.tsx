"use client";

import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import Link from "next/link";
import { FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { formatDate, daysUntil, getExpiryStatus } from "@/lib/utils";

export default function DocumentsPage() {
  const trpc = useTRPC();

  const expirySummary = useQuery(trpc.documents.getExpirySummary.queryOptions());
  const upcoming = useQuery(
    trpc.documents.getUpcomingExpirations.queryOptions({ days: 90, limit: 50 })
  );

  const summaryCards = [
    { label: "Expired", count: expirySummary.data?.expired ?? 0, variant: "critical" as const },
    { label: "Critical (<30d)", count: expirySummary.data?.critical ?? 0, variant: "critical" as const },
    { label: "Warning (30-60d)", count: expirySummary.data?.warning ?? 0, variant: "warning" as const },
    { label: "Valid (>60d)", count: expirySummary.data?.valid ?? 0, variant: "success" as const },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <FileText className="h-6 w-6" /> Documents
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Overview of all worker documents across your agency
        </p>
      </div>

      {/* Expiry summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {summaryCards.map((item) => (
          <Card key={item.label}>
            <CardContent className="p-4 text-center">
              <p className="text-3xl font-bold">{item.count}</p>
              <Badge variant={item.variant} className="mt-1">{item.label}</Badge>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Upcoming expirations table */}
      <Card>
        <CardHeader>
          <CardTitle>Documents Expiring in Next 90 Days</CardTitle>
          <CardDescription>
            Sorted by expiry date. Click worker name to manage documents.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Document</TableHead>
                <TableHead>Worker</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Expiry Date</TableHead>
                <TableHead>Days Left</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!upcoming.data || upcoming.data.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-12 text-muted-foreground">
                    <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p>{upcoming.isLoading ? "Loading..." : "No documents expiring in the next 90 days"}</p>
                  </TableCell>
                </TableRow>
              ) : (
                upcoming.data.map((item) => {
                  const days = daysUntil(item.document.expiryDate);
                  const status = getExpiryStatus(days);
                  return (
                    <TableRow key={item.document.id}>
                      <TableCell className="font-medium">{item.document.name}</TableCell>
                      <TableCell>
                        <Link
                          href={`/workers/${item.document.workerId}`}
                          className="text-blue-600 hover:underline"
                        >
                          {item.workerFirstName} {item.workerLastName}
                        </Link>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{item.document.type}</TableCell>
                      <TableCell>{formatDate(item.document.expiryDate)}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            status === "expired" || status === "critical"
                              ? "critical"
                              : status === "warning"
                                ? "warning"
                                : "success"
                          }
                        >
                          {days !== null ? (days <= 0 ? "Expired" : `${days}d`) : "—"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
