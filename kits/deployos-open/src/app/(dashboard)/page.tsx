"use client";

import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import {
  Users,
  Building2,
  Briefcase,
  Plane,
  FileText,
  AlertTriangle,
  Clock,
  CheckCircle,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { formatDate, daysUntil, getExpiryStatus } from "@/lib/utils";

export default function DashboardPage() {
  const trpc = useTRPC();

  const workerStats = useQuery(trpc.workers.getStats.queryOptions());
  const deploymentStats = useQuery(trpc.deployments.getStats.queryOptions());
  const expirySummary = useQuery(trpc.documents.getExpirySummary.queryOptions());
  const upcomingExpirations = useQuery(
    trpc.documents.getUpcomingExpirations.queryOptions({ days: 30, limit: 10 })
  );
  const alertStats = useQuery(trpc.compliance.getAlertStats.queryOptions());
  const employerList = useQuery(
    trpc.employers.list.queryOptions({ page: 1, pageSize: 1 })
  );
  const jobOrderList = useQuery(
    trpc.jobOrders.list.queryOptions({ page: 1, pageSize: 1 })
  );

  const stats = [
    {
      label: "Total Workers",
      value: workerStats.data?.total ?? "—",
      icon: Users,
      href: "/workers",
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      label: "Employers",
      value: employerList.data?.total ?? "—",
      icon: Building2,
      href: "/employers",
      color: "text-emerald-600",
      bg: "bg-emerald-50",
    },
    {
      label: "Active Job Orders",
      value: jobOrderList.data?.total ?? "—",
      icon: Briefcase,
      href: "/job-orders",
      color: "text-purple-600",
      bg: "bg-purple-50",
    },
    {
      label: "Active Deployments",
      value: deploymentStats.data?.total ?? "—",
      icon: Plane,
      href: "/deployments",
      color: "text-orange-600",
      bg: "bg-orange-50",
    },
  ];

  const docStatusCards = [
    {
      label: "Expired",
      count: expirySummary.data?.expired ?? 0,
      variant: "critical" as const,
      icon: AlertTriangle,
    },
    {
      label: "Expiring Soon",
      count:
        (expirySummary.data?.critical ?? 0) +
        (expirySummary.data?.warning ?? 0),
      variant: "warning" as const,
      icon: Clock,
    },
    {
      label: "Valid",
      count: expirySummary.data?.valid ?? 0,
      variant: "success" as const,
      icon: CheckCircle,
    },
  ];

  const deployStages = ["processing", "cleared", "deployed", "active", "returned"];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Dashboard
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Overview of your recruitment operations
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href}>
            <Card className="hover:shadow-md transition-shadow cursor-pointer">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`h-10 w-10 rounded-lg ${stat.bg} flex items-center justify-center`}
                  >
                    <stat.icon className={`h-5 w-5 ${stat.color}`} />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{stat.value}</p>
                    <p className="text-xs text-muted-foreground">
                      {stat.label}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Document Status + Upcoming Deadlines */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Document Status
            </CardTitle>
            <CardDescription>
              Document expiry overview across all workers
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {docStatusCards.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-gray-800"
                >
                  <div className="flex items-center gap-2">
                    <item.icon className="h-4 w-4" />
                    <span className="text-sm font-medium">{item.label}</span>
                  </div>
                  <Badge variant={item.variant}>{item.count}</Badge>
                </div>
              ))}
            </div>
            <Button variant="outline" className="w-full mt-4" asChild>
              <Link href="/documents">View All Documents</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Upcoming Deadlines
            </CardTitle>
            <CardDescription>
              Documents expiring in the next 30 days
            </CardDescription>
          </CardHeader>
          <CardContent>
            {upcomingExpirations.data && upcomingExpirations.data.length > 0 ? (
              <div className="space-y-2">
                {upcomingExpirations.data.map((item) => {
                  const days = daysUntil(item.document.expiryDate);
                  const status = getExpiryStatus(days);
                  return (
                    <div
                      key={item.document.id}
                      className="flex items-center justify-between p-2 rounded-lg bg-gray-50 dark:bg-gray-800 text-sm"
                    >
                      <div>
                        <p className="font-medium">{item.document.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.workerFirstName} {item.workerLastName}
                        </p>
                      </div>
                      <Badge
                        variant={
                          status === "expired" || status === "critical"
                            ? "critical"
                            : status === "warning"
                              ? "warning"
                              : "success"
                        }
                      >
                        {days !== null
                          ? days <= 0
                            ? "Expired"
                            : `${days}d left`
                          : "—"}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">
                {upcomingExpirations.isLoading
                  ? "Loading..."
                  : "No upcoming expirations"}
              </div>
            )}
            <Button variant="outline" className="w-full mt-4" asChild>
              <Link href="/compliance">View Compliance Alerts</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Deployment Pipeline */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plane className="h-5 w-5" />
            Deployment Pipeline
          </CardTitle>
          <CardDescription>
            Workers at each stage of the deployment process
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            {deployStages.map((stage) => (
              <div
                key={stage}
                className="flex-1 min-w-[120px] text-center p-4 rounded-lg bg-gray-50 dark:bg-gray-800"
              >
                <p className="text-2xl font-bold">
                  {deploymentStats.data?.byStatus[stage] ?? 0}
                </p>
                <p className="text-xs text-muted-foreground capitalize">
                  {stage}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
