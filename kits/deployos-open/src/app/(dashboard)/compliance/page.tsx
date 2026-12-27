"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { Shield, AlertTriangle, Clock, CheckCircle, RefreshCw, Eye, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card";
import { formatDate } from "@/lib/utils";

const severityColors: Record<string, "critical" | "warning" | "default"> = {
  critical: "critical",
  warning: "warning",
  info: "default",
};

export default function CompliancePage() {
  const trpc = useTRPC();
  const queryClient = useQueryClient();
  const [severityFilter, setSeverityFilter] = useState<string>("");

  const stats = useQuery(trpc.compliance.getAlertStats.queryOptions());
  const { data: alertData, isLoading } = useQuery(
    trpc.compliance.getAlerts.queryOptions({
      page: 1,
      pageSize: 50,
      severity: (severityFilter || undefined) as "info" | "warning" | "critical" | undefined,
    })
  );

  const runCheck = useMutation(
    trpc.compliance.runCheck.mutationOptions({
      onSuccess: (result) => {
        queryClient.invalidateQueries({ queryKey: trpc.compliance.getAlerts.queryKey() });
        queryClient.invalidateQueries({ queryKey: trpc.compliance.getAlertStats.queryKey() });
        alert(`Compliance check complete. ${result.alertsCreated} alerts created.`);
      },
    })
  );

  const markRead = useMutation(
    trpc.compliance.markAsRead.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: trpc.compliance.getAlerts.queryKey() });
        queryClient.invalidateQueries({ queryKey: trpc.compliance.getAlertStats.queryKey() });
      },
    })
  );

  const dismiss = useMutation(
    trpc.compliance.dismiss.mutationOptions({
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: trpc.compliance.getAlerts.queryKey() });
        queryClient.invalidateQueries({ queryKey: trpc.compliance.getAlertStats.queryKey() });
      },
    })
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Shield className="h-6 w-6" /> Compliance
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Monitor document expiry and compliance alerts
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => runCheck.mutate()}
          disabled={runCheck.isPending}
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${runCheck.isPending ? "animate-spin" : ""}`} />
          {runCheck.isPending ? "Checking..." : "Run Compliance Check"}
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4">
        <Card
          className={`cursor-pointer ${severityFilter === "critical" ? "ring-2 ring-red-500" : ""}`}
          onClick={() => setSeverityFilter(severityFilter === "critical" ? "" : "critical")}
        >
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-red-50 flex items-center justify-center">
              <AlertTriangle className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.data?.critical ?? 0}</p>
              <p className="text-xs text-muted-foreground">Critical</p>
            </div>
          </CardContent>
        </Card>
        <Card
          className={`cursor-pointer ${severityFilter === "warning" ? "ring-2 ring-yellow-500" : ""}`}
          onClick={() => setSeverityFilter(severityFilter === "warning" ? "" : "warning")}
        >
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-yellow-50 flex items-center justify-center">
              <Clock className="h-5 w-5 text-yellow-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.data?.warning ?? 0}</p>
              <p className="text-xs text-muted-foreground">Warnings</p>
            </div>
          </CardContent>
        </Card>
        <Card
          className={`cursor-pointer ${severityFilter === "info" ? "ring-2 ring-blue-500" : ""}`}
          onClick={() => setSeverityFilter(severityFilter === "info" ? "" : "info")}
        >
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-blue-50 flex items-center justify-center">
              <CheckCircle className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.data?.info ?? 0}</p>
              <p className="text-xs text-muted-foreground">Info</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Unread count */}
      {stats.data && stats.data.unread > 0 && (
        <div className="p-3 rounded-lg bg-blue-50 text-blue-700 text-sm border border-blue-200">
          You have {stats.data.unread} unread alert{stats.data.unread > 1 ? "s" : ""}
        </div>
      )}

      {/* Alert list */}
      <Card>
        <CardHeader>
          <CardTitle>Active Alerts</CardTitle>
          <CardDescription>Unresolved compliance issues requiring attention</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-center py-8 text-muted-foreground">Loading...</p>
          ) : !alertData || alertData.alerts.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm">
              <Shield className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No compliance alerts</p>
              <p className="text-xs mt-1">Run a compliance check to scan for issues</p>
            </div>
          ) : (
            <div className="space-y-3">
              {alertData.alerts.map((item) => (
                <div
                  key={item.alert.id}
                  className={`p-4 rounded-lg border ${!item.alert.isRead ? "bg-blue-50/50 border-blue-200" : "bg-gray-50 border-gray-200"}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant={severityColors[item.alert.severity] ?? "default"}>
                          {item.alert.severity}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {item.alert.type.replace(/_/g, " ")}
                        </span>
                        {!item.alert.isRead && (
                          <span className="h-2 w-2 rounded-full bg-blue-500" />
                        )}
                      </div>
                      <p className="font-medium text-sm">{item.alert.title}</p>
                      <p className="text-sm text-muted-foreground mt-1">{item.alert.message}</p>
                      {item.workerFirstName && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Worker: {item.workerFirstName} {item.workerLastName}
                        </p>
                      )}
                      {item.alert.actionRequired && (
                        <p className="text-xs text-blue-600 mt-1">{item.alert.actionRequired}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      {!item.alert.isRead && (
                        <Button
                          variant="ghost" size="icon" className="h-8 w-8"
                          title="Mark as read"
                          onClick={() => markRead.mutate({ ids: [item.alert.id] })}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      )}
                      <Button
                        variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground"
                        title="Dismiss"
                        onClick={() => dismiss.mutate({ id: item.alert.id })}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
