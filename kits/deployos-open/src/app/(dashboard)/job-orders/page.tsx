"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import Link from "next/link";
import { Briefcase, Plus, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { formatDate } from "@/lib/utils";

const statusColors: Record<string, "default" | "success" | "warning" | "critical" | "secondary"> = {
  draft: "secondary",
  approved: "default",
  recruiting: "warning",
  filled: "success",
  closed: "secondary",
  cancelled: "critical",
};

type JobOrderStatus = "draft" | "approved" | "recruiting" | "filled" | "closed" | "cancelled";

export default function JobOrdersPage() {
  const trpc = useTRPC();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery(
    trpc.jobOrders.list.queryOptions({
      page,
      pageSize: 20,
      search: search || undefined,
      status: (statusFilter || undefined) as JobOrderStatus | undefined,
    })
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Briefcase className="h-6 w-6" /> Job Orders
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {data ? `${data.total} job orders` : "Manage job orders and match workers"}
          </p>
        </div>
        <Button asChild>
          <Link href="/job-orders/new"><Plus className="h-4 w-4 mr-2" /> New Job Order</Link>
        </Button>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search job orders..." className="pl-8" value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <select className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
              value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
              <option value="">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="approved">Approved</option>
              <option value="recruiting">Recruiting</option>
              <option value="filled">Filled</option>
              <option value="closed">Closed</option>
            </select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Employer</TableHead>
                <TableHead>Country</TableHead>
                <TableHead>Positions</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Deadline</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={7} className="text-center py-12 text-muted-foreground">Loading...</TableCell></TableRow>
              ) : !data || data.jobOrders.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                  <Briefcase className="h-8 w-8 mx-auto mb-2 opacity-50" /><p>No job orders found</p>
                </TableCell></TableRow>
              ) : (
                data.jobOrders.map((item) => (
                  <TableRow key={item.jobOrder.id}>
                    <TableCell>
                      <Link href={`/job-orders/${item.jobOrder.id}`} className="font-medium hover:underline">
                        {item.jobOrder.title}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{item.employerName || "—"}</TableCell>
                    <TableCell>{item.jobOrder.country}</TableCell>
                    <TableCell>{item.jobOrder.filledCount}/{item.jobOrder.positionCount}</TableCell>
                    <TableCell>
                      <Badge variant={statusColors[item.jobOrder.status] ?? "secondary"}>
                        {item.jobOrder.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-xs">{formatDate(item.jobOrder.deadline)}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/job-orders/${item.jobOrder.id}`}>View</Link>
                      </Button>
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
