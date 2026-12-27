"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { Plane, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { formatDate } from "@/lib/utils";

const stageConfig = [
  { key: "processing", label: "Processing", color: "bg-yellow-500" },
  { key: "cleared", label: "Cleared", color: "bg-blue-500" },
  { key: "deployed", label: "Deployed", color: "bg-green-500" },
  { key: "active", label: "Active", color: "bg-emerald-500" },
  { key: "returned", label: "Returned", color: "bg-gray-400" },
];

const statusColors: Record<string, "default" | "success" | "warning" | "critical" | "secondary"> = {
  processing: "warning",
  cleared: "default",
  deployed: "success",
  active: "success",
  returned: "secondary",
  cancelled: "critical",
};

type DeploymentStatus = "processing" | "cleared" | "deployed" | "active" | "returned" | "cancelled";

export default function DeploymentsPage() {
  const trpc = useTRPC();
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [page, setPage] = useState(1);

  const stats = useQuery(trpc.deployments.getStats.queryOptions());
  const { data, isLoading } = useQuery(
    trpc.deployments.list.queryOptions({
      page,
      pageSize: 20,
      status: (statusFilter || undefined) as DeploymentStatus | undefined,
    })
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Plane className="h-6 w-6" /> Deployments
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Track workers through each stage of the deployment pipeline
        </p>
      </div>

      {/* Pipeline stages */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {stageConfig.map((stage) => (
          <Card
            key={stage.key}
            className={`cursor-pointer transition-shadow hover:shadow-md ${statusFilter === stage.key ? "ring-2 ring-blue-500" : ""}`}
            onClick={() => {
              setStatusFilter(statusFilter === stage.key ? "" : stage.key);
              setPage(1);
            }}
          >
            <CardContent className="p-4 text-center">
              <div className={`h-2 w-full rounded-full ${stage.color} mb-3`} />
              <p className="text-3xl font-bold">
                {stats.data?.byStatus[stage.key] ?? 0}
              </p>
              <p className="text-sm text-muted-foreground">{stage.label}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Deployment list */}
      <Card>
        <CardHeader>
          <CardTitle>
            {statusFilter ? `${statusFilter.charAt(0).toUpperCase() + statusFilter.slice(1)} Deployments` : "All Deployments"}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Worker</TableHead>
                <TableHead>Job</TableHead>
                <TableHead>Employer</TableHead>
                <TableHead>Destination</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Contract Start</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-12 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : !data || data.deployments.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                  <Plane className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>No deployments found</p>
                </TableCell></TableRow>
              ) : (
                data.deployments.map((item) => (
                  <TableRow key={item.deployment.id}>
                    <TableCell className="font-medium">
                      {item.workerFirstName} {item.workerLastName}
                    </TableCell>
                    <TableCell>{item.jobTitle}</TableCell>
                    <TableCell className="text-muted-foreground">{item.employerName || "—"}</TableCell>
                    <TableCell>{item.destinationCountry}</TableCell>
                    <TableCell>
                      <Badge variant={statusColors[item.deployment.status] ?? "secondary"}>
                        {item.deployment.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-xs">
                      {formatDate(item.deployment.contractStart)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {data && data.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t">
              <p className="text-sm text-muted-foreground">Page {data.page} of {data.totalPages}</p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="sm" disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
