"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import Link from "next/link";
import {
  Users,
  Plus,
  Search,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate } from "@/lib/utils";

const statusColors: Record<string, "default" | "success" | "warning" | "critical" | "secondary"> = {
  applicant: "secondary",
  screened: "default",
  selected: "default",
  processing: "warning",
  deployed: "success",
  active: "success",
  returned: "secondary",
  blacklisted: "critical",
};

type WorkerStatus = "applicant" | "screened" | "selected" | "processing" | "deployed" | "active" | "returned" | "blacklisted";

export default function WorkersPage() {
  const trpc = useTRPC();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery(
    trpc.workers.list.queryOptions({
      page,
      pageSize: 20,
      search: search || undefined,
      status: (statusFilter || undefined) as WorkerStatus | undefined,
    })
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Users className="h-6 w-6" />
            Workers
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {data ? `${data.total} workers total` : "Manage your worker database"}
          </p>
        </div>
        <Button asChild>
          <Link href="/workers/new">
            <Plus className="h-4 w-4 mr-2" />
            Add Worker
          </Link>
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name or email..."
                className="pl-8"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <select
              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="applicant">Applicant</option>
              <option value="screened">Screened</option>
              <option value="selected">Selected</option>
              <option value="processing">Processing</option>
              <option value="deployed">Deployed</option>
              <option value="active">Active</option>
              <option value="returned">Returned</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Nationality</TableHead>
                <TableHead>Added</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                    Loading...
                  </TableCell>
                </TableRow>
              ) : !data || data.workers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                    <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p>No workers found</p>
                    <p className="text-xs mt-1">
                      Click &quot;Add Worker&quot; to get started
                    </p>
                  </TableCell>
                </TableRow>
              ) : (
                data.workers.map((worker) => (
                  <TableRow key={worker.id}>
                    <TableCell>
                      <Link
                        href={`/workers/${worker.id}`}
                        className="font-medium hover:underline"
                      >
                        {worker.firstName} {worker.lastName}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {worker.email ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {worker.phone ?? "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusColors[worker.status] ?? "secondary"}>
                        {worker.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{worker.nationality ?? "—"}</TableCell>
                    <TableCell className="text-muted-foreground text-xs">
                      {formatDate(worker.createdAt)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/workers/${worker.id}`}>View</Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {/* Pagination */}
          {data && data.totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t">
              <p className="text-sm text-muted-foreground">
                Page {data.page} of {data.totalPages} ({data.total} total)
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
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
