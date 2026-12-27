"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Handshake,
  ArrowRight,
  DollarSign,
  TrendingUp,
  Trophy,
  XCircle,
  Pencil,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

import type { DealStage } from "@/types/database";

const STAGE_CONFIG: Record<
  DealStage,
  {
    label: string;
    variant: "default" | "secondary" | "outline" | "destructive";
    nextStages: { stage: DealStage; label: string }[];
  }
> = {
  researching: {
    label: "Researching",
    variant: "secondary",
    nextStages: [
      { stage: "drafting", label: "Start Drafting" },
      { stage: "closed_lost", label: "Drop" },
    ],
  },
  drafting: {
    label: "Drafting",
    variant: "secondary",
    nextStages: [
      { stage: "sent", label: "Mark Sent" },
      { stage: "researching", label: "Back to Research" },
      { stage: "closed_lost", label: "Drop" },
    ],
  },
  sent: {
    label: "Sent",
    variant: "outline",
    nextStages: [
      { stage: "follow_up", label: "Follow Up" },
      { stage: "responded", label: "Got Response" },
      { stage: "closed_lost", label: "No Response" },
    ],
  },
  follow_up: {
    label: "Follow-up",
    variant: "outline",
    nextStages: [
      { stage: "responded", label: "Got Response" },
      { stage: "closed_lost", label: "No Response" },
    ],
  },
  responded: {
    label: "Responded",
    variant: "default",
    nextStages: [
      { stage: "negotiating", label: "Start Negotiation" },
      { stage: "closed_won", label: "Close Won" },
      { stage: "closed_lost", label: "Close Lost" },
    ],
  },
  negotiating: {
    label: "Negotiating",
    variant: "default",
    nextStages: [
      { stage: "closed_won", label: "Close Won" },
      { stage: "closed_lost", label: "Close Lost" },
    ],
  },
  closed_won: {
    label: "Won",
    variant: "default",
    nextStages: [],
  },
  closed_lost: {
    label: "Lost",
    variant: "destructive",
    nextStages: [{ stage: "researching", label: "Reopen" }],
  },
};

const PIPELINE_ORDER: DealStage[] = [
  "researching",
  "drafting",
  "sent",
  "follow_up",
  "responded",
  "negotiating",
  "closed_won",
  "closed_lost",
];

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function DealsPage() {
  const [expandedDealId, setExpandedDealId] = useState<string | null>(null);
  const [editingDeal, setEditingDeal] = useState<{
    id: string;
    rateProposed: string;
    rateOffered: string;
    rateFinal: string;
    integrationType: string;
    notes: string;
  } | null>(null);

  const utils = trpc.useUtils();

  const { data: dealsData, isLoading: dealsLoading } =
    trpc.deals.list.useQuery();
  const { data: statsData, isLoading: statsLoading } =
    trpc.deals.getStats.useQuery();

  const deals = dealsData?.deals ?? [];
  const stats = statsData ?? {
    total: 0,
    open: 0,
    won: 0,
    lost: 0,
    totalRevenue: 0,
    totalProposed: 0,
    winRate: 0,
  };

  const updateStageMutation = trpc.deals.updateStage.useMutation({
    onSuccess: () => {
      utils.deals.list.invalidate();
      utils.deals.getStats.invalidate();
    },
  });

  const updateDealMutation = trpc.deals.update.useMutation({
    onSuccess: () => {
      utils.deals.list.invalidate();
      utils.deals.getStats.invalidate();
      setEditingDeal(null);
    },
  });

  function toggleExpand(dealId: string) {
    setExpandedDealId((prev) => (prev === dealId ? null : dealId));
  }

  function getBrandName(deal: (typeof deals)[number]): string {
    const brand = deal.brands as unknown as { name: string } | null;
    return brand?.name ?? "Unknown Brand";
  }

  function getPitchSubject(deal: (typeof deals)[number]): string {
    const pitch = deal.pitches as unknown as { subject: string } | null;
    return pitch?.subject ?? "No pitch subject";
  }

  // Group deals by stage for pipeline view
  const dealsByStage = PIPELINE_ORDER.reduce(
    (acc, stage) => {
      acc[stage] = deals.filter((d) => d.stage === stage);
      return acc;
    },
    {} as Record<DealStage, typeof deals>
  );

  // Only show stages that have deals or are active pipeline stages
  const activeStages = PIPELINE_ORDER.filter(
    (stage) =>
      dealsByStage[stage].length > 0 ||
      (stage !== "closed_won" && stage !== "closed_lost")
  );

  function renderDealCard(deal: (typeof deals)[number]) {
    const stage = deal.stage as DealStage;
    const config = STAGE_CONFIG[stage];
    const isExpanded = expandedDealId === deal.id;
    const brandName = getBrandName(deal);

    return (
      <Card key={deal.id} className="transition-shadow hover:shadow-md">
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center gap-2">
                <Badge variant={config.variant}>{config.label}</Badge>
                {deal.rate_proposed && (
                  <span className="text-xs font-medium text-muted-foreground">
                    {formatCurrency(deal.rate_proposed)}
                  </span>
                )}
              </div>
              <CardTitle className="truncate">{brandName}</CardTitle>
              <CardDescription className="truncate">
                {deal.integration_type || getPitchSubject(deal)}
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => toggleExpand(deal.id)}
            >
              {isExpanded ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
          </div>
        </CardHeader>

        {isExpanded && (
          <CardContent>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-muted-foreground">Proposed Rate</p>
                  <p className="font-medium">
                    {deal.rate_proposed
                      ? formatCurrency(deal.rate_proposed)
                      : "---"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Offered Rate</p>
                  <p className="font-medium">
                    {deal.rate_offered
                      ? formatCurrency(deal.rate_offered)
                      : "---"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Final Rate</p>
                  <p className="font-medium">
                    {deal.rate_final
                      ? formatCurrency(deal.rate_final)
                      : "---"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Integration</p>
                  <p className="font-medium">
                    {deal.integration_type || "---"}
                  </p>
                </div>
              </div>
              {deal.notes && (
                <div>
                  <p className="text-xs text-muted-foreground">Notes</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm">
                    {deal.notes}
                  </p>
                </div>
              )}
              <div className="text-xs text-muted-foreground">
                Created {formatDate(deal.created_at)} | Updated{" "}
                {formatDate(deal.updated_at)}
              </div>
            </div>
          </CardContent>
        )}

        <CardFooter>
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {config.nextStages.map((next) => (
                <Button
                  key={next.stage}
                  size="sm"
                  variant={
                    next.stage === "closed_lost" ? "destructive" : "default"
                  }
                  onClick={() =>
                    updateStageMutation.mutate({
                      dealId: deal.id,
                      stage: next.stage,
                    })
                  }
                  disabled={updateStageMutation.isPending}
                >
                  {next.stage === "closed_won" && (
                    <Trophy className="h-3.5 w-3.5" />
                  )}
                  {next.stage === "closed_lost" && (
                    <XCircle className="h-3.5 w-3.5" />
                  )}
                  {next.stage !== "closed_won" &&
                    next.stage !== "closed_lost" && (
                      <ArrowRight className="h-3.5 w-3.5" />
                    )}
                  {next.label}
                </Button>
              ))}
            </div>
            <Dialog
              open={editingDeal?.id === deal.id}
              onOpenChange={(open) => {
                if (open) {
                  setEditingDeal({
                    id: deal.id,
                    rateProposed: deal.rate_proposed?.toString() ?? "",
                    rateOffered: deal.rate_offered?.toString() ?? "",
                    rateFinal: deal.rate_final?.toString() ?? "",
                    integrationType: deal.integration_type ?? "",
                    notes: deal.notes ?? "",
                  });
                } else {
                  setEditingDeal(null);
                }
              }}
            >
              <DialogTrigger render={<Button variant="ghost" size="icon-sm" />}>
                <Pencil className="h-3.5 w-3.5" />
              </DialogTrigger>
              <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                  <DialogTitle>Edit Deal</DialogTitle>
                  <DialogDescription>
                    Update deal details for {brandName}.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-2">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium">
                        Proposed Rate ($)
                      </label>
                      <Input
                        type="number"
                        value={editingDeal?.rateProposed ?? ""}
                        onChange={(e) =>
                          setEditingDeal((prev) =>
                            prev
                              ? { ...prev, rateProposed: e.target.value }
                              : null
                          )
                        }
                        placeholder="0"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">
                        Offered Rate ($)
                      </label>
                      <Input
                        type="number"
                        value={editingDeal?.rateOffered ?? ""}
                        onChange={(e) =>
                          setEditingDeal((prev) =>
                            prev
                              ? { ...prev, rateOffered: e.target.value }
                              : null
                          )
                        }
                        placeholder="0"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">
                        Final Rate ($)
                      </label>
                      <Input
                        type="number"
                        value={editingDeal?.rateFinal ?? ""}
                        onChange={(e) =>
                          setEditingDeal((prev) =>
                            prev
                              ? { ...prev, rateFinal: e.target.value }
                              : null
                          )
                        }
                        placeholder="0"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">
                        Integration Type
                      </label>
                      <Input
                        value={editingDeal?.integrationType ?? ""}
                        onChange={(e) =>
                          setEditingDeal((prev) =>
                            prev
                              ? { ...prev, integrationType: e.target.value }
                              : null
                          )
                        }
                        placeholder="e.g., Dedicated, Integration, Mention"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Notes</label>
                    <textarea
                      className="flex min-h-[100px] w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 dark:bg-input/30"
                      value={editingDeal?.notes ?? ""}
                      onChange={(e) =>
                        setEditingDeal((prev) =>
                          prev ? { ...prev, notes: e.target.value } : null
                        )
                      }
                      placeholder="Deal notes, contact info, timeline..."
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    onClick={() => {
                      if (editingDeal) {
                        const updatePayload: {
                          dealId: string;
                          rateProposed?: number;
                          rateOffered?: number;
                          rateFinal?: number;
                          integrationType?: string;
                          notes?: string;
                        } = {
                          dealId: editingDeal.id,
                        };
                        if (editingDeal.rateProposed)
                          updatePayload.rateProposed = parseFloat(
                            editingDeal.rateProposed
                          );
                        if (editingDeal.rateOffered)
                          updatePayload.rateOffered = parseFloat(
                            editingDeal.rateOffered
                          );
                        if (editingDeal.rateFinal)
                          updatePayload.rateFinal = parseFloat(
                            editingDeal.rateFinal
                          );
                        if (editingDeal.integrationType)
                          updatePayload.integrationType =
                            editingDeal.integrationType;
                        updatePayload.notes = editingDeal.notes;
                        updateDealMutation.mutate(updatePayload);
                      }
                    }}
                    disabled={updateDealMutation.isPending}
                  >
                    {updateDealMutation.isPending
                      ? "Saving..."
                      : "Save Changes"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardFooter>
      </Card>
    );
  }

  if (dealsLoading || statsLoading) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Deal Pipeline</h1>
          <p className="text-muted-foreground">
            Track your sponsorship deals from first contact to close.
          </p>
        </div>
        <div className="flex items-center justify-center py-12">
          <div className="text-sm text-muted-foreground">
            Loading deals...
          </div>
        </div>
      </div>
    );
  }

  if (deals.length === 0) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Deal Pipeline</h1>
          <p className="text-muted-foreground">
            Track your sponsorship deals from first contact to close.
          </p>
        </div>

        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Handshake className="h-6 w-6 text-muted-foreground" />
            </div>
            <CardTitle>No deals in pipeline</CardTitle>
            <CardDescription>
              When you approve and send pitches, create deals to track them
              through your pipeline.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <p className="mb-4 text-sm text-muted-foreground">
              Your deal pipeline tracks stages from researching to closed.
            </p>
            <Button variant="outline" size="sm" render={<a href="/pitches" />}>
              <ArrowRight className="h-3.5 w-3.5" />
              View Pitches
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Deal Pipeline</h1>
        <p className="text-muted-foreground">
          Track your sponsorship deals from first contact to close.
        </p>
      </div>

      {/* Stats summary */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <Card size="sm">
          <CardContent className="text-center">
            <div className="mb-1 flex items-center justify-center">
              <Handshake className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-2xl font-bold">{stats.total}</p>
            <p className="text-xs text-muted-foreground">Total Deals</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent className="text-center">
            <div className="mb-1 flex items-center justify-center">
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-2xl font-bold">{stats.open}</p>
            <p className="text-xs text-muted-foreground">Open</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent className="text-center">
            <div className="mb-1 flex items-center justify-center">
              <Trophy className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-2xl font-bold">{stats.won}</p>
            <p className="text-xs text-muted-foreground">Won</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent className="text-center">
            <div className="mb-1 flex items-center justify-center">
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-2xl font-bold">
              {formatCurrency(stats.totalRevenue)}
            </p>
            <p className="text-xs text-muted-foreground">Revenue</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent className="text-center">
            <div className="mb-1 flex items-center justify-center">
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </div>
            <p className="text-2xl font-bold">{stats.winRate}%</p>
            <p className="text-xs text-muted-foreground">Win Rate</p>
          </CardContent>
        </Card>
      </div>

      {/* Pipeline view grouped by stage */}
      <div className="space-y-6">
        {activeStages.map((stage) => {
          const stageDeals = dealsByStage[stage];
          const config = STAGE_CONFIG[stage];

          if (stageDeals.length === 0) return null;

          return (
            <div key={stage}>
              <div className="mb-3 flex items-center gap-2">
                <Badge variant={config.variant}>{config.label}</Badge>
                <span className="text-sm text-muted-foreground">
                  {stageDeals.length} deal{stageDeals.length !== 1 ? "s" : ""}
                </span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {stageDeals.map((deal) => renderDealCard(deal))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
