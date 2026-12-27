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
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs";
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
  Send,
  CheckCircle,
  Clock,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronUp,
  MailCheck,
  ArrowRight,
} from "lucide-react";

type PitchStatus = "draft" | "approved" | "sent" | "bounced";

const STATUS_CONFIG: Record<
  PitchStatus,
  { label: string; variant: "default" | "secondary" | "outline" | "destructive" }
> = {
  draft: { label: "Draft", variant: "secondary" },
  approved: { label: "Approved", variant: "outline" },
  sent: { label: "Sent", variant: "default" },
  bounced: { label: "Bounced", variant: "destructive" },
};

export default function PitchesPage() {
  const [expandedPitchId, setExpandedPitchId] = useState<string | null>(null);
  const [editingPitch, setEditingPitch] = useState<{
    id: string;
    subject: string;
    body: string;
  } | null>(null);

  const utils = trpc.useUtils();

  const { data, isLoading } = trpc.pitches.list.useQuery();
  const pitches = data?.pitches ?? [];

  const updateMutation = trpc.pitches.update.useMutation({
    onSuccess: () => {
      utils.pitches.list.invalidate();
      setEditingPitch(null);
    },
  });

  const updateStatusMutation = trpc.pitches.updateStatus.useMutation({
    onSuccess: () => {
      utils.pitches.list.invalidate();
    },
  });

  const deleteMutation = trpc.pitches.delete.useMutation({
    onSuccess: () => {
      utils.pitches.list.invalidate();
    },
  });

  const draftPitches = pitches.filter((p) => p.status === "draft");
  const approvedPitches = pitches.filter((p) => p.status === "approved");
  const sentPitches = pitches.filter(
    (p) => p.status === "sent" || p.status === "bounced"
  );

  function toggleExpand(pitchId: string) {
    setExpandedPitchId((prev) => (prev === pitchId ? null : pitchId));
  }

  function getBrandName(pitch: (typeof pitches)[number]): string {
    const match = pitch.matches as unknown as {
      brands?: { name: string };
    } | null;
    return match?.brands?.name ?? "Unknown Brand";
  }

  function formatDate(dateStr: string): string {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function renderPitchCard(pitch: (typeof pitches)[number]) {
    const status = pitch.status as PitchStatus;
    const config = STATUS_CONFIG[status];
    const isExpanded = expandedPitchId === pitch.id;
    const brandName = getBrandName(pitch);

    return (
      <Card key={pitch.id} className="transition-shadow hover:shadow-md">
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center gap-2">
                <Badge variant={config.variant}>{config.label}</Badge>
                <span className="text-xs text-muted-foreground">
                  {formatDate(pitch.created_at)}
                </span>
              </div>
              <CardTitle className="truncate">{brandName}</CardTitle>
              <CardDescription className="truncate">
                {pitch.subject}
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => toggleExpand(pitch.id)}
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
            <div className="rounded-lg bg-muted/50 p-4">
              <p className="mb-2 text-xs font-medium text-muted-foreground">
                Subject: {pitch.subject}
              </p>
              <div className="whitespace-pre-wrap text-sm leading-relaxed">
                {pitch.body}
              </div>
            </div>
            {pitch.sent_at && (
              <p className="mt-2 text-xs text-muted-foreground">
                Sent on {formatDate(pitch.sent_at)}
              </p>
            )}
          </CardContent>
        )}

        <CardFooter>
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex gap-2">
              {status === "draft" && (
                <Button
                  size="sm"
                  onClick={() =>
                    updateStatusMutation.mutate({
                      pitchId: pitch.id,
                      status: "approved",
                    })
                  }
                  disabled={updateStatusMutation.isPending}
                >
                  <CheckCircle className="h-3.5 w-3.5" />
                  Approve
                </Button>
              )}
              {status === "approved" && (
                <>
                  <Button
                    size="sm"
                    onClick={() =>
                      updateStatusMutation.mutate({
                        pitchId: pitch.id,
                        status: "sent",
                      })
                    }
                    disabled={updateStatusMutation.isPending}
                  >
                    <Send className="h-3.5 w-3.5" />
                    Mark Sent
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      updateStatusMutation.mutate({
                        pitchId: pitch.id,
                        status: "draft",
                      })
                    }
                    disabled={updateStatusMutation.isPending}
                  >
                    Back to Draft
                  </Button>
                </>
              )}
              {status === "bounced" && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    updateStatusMutation.mutate({
                      pitchId: pitch.id,
                      status: "draft",
                    })
                  }
                  disabled={updateStatusMutation.isPending}
                >
                  Reset to Draft
                </Button>
              )}
            </div>
            <div className="flex gap-1">
              {(status === "draft" || status === "approved") && (
                <Dialog
                  open={editingPitch?.id === pitch.id}
                  onOpenChange={(open) => {
                    if (open) {
                      setEditingPitch({
                        id: pitch.id,
                        subject: pitch.subject,
                        body: pitch.body,
                      });
                    } else {
                      setEditingPitch(null);
                    }
                  }}
                >
                  <DialogTrigger
                    render={
                      <Button variant="ghost" size="icon-sm" />
                    }
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                      <DialogTitle>Edit Pitch</DialogTitle>
                      <DialogDescription>
                        Modify the subject line and email body for your pitch to{" "}
                        {brandName}.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Subject</label>
                        <Input
                          value={editingPitch?.subject ?? ""}
                          onChange={(e) =>
                            setEditingPitch((prev) =>
                              prev
                                ? { ...prev, subject: e.target.value }
                                : null
                            )
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Body</label>
                        <textarea
                          className="flex min-h-[200px] w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 dark:bg-input/30"
                          value={editingPitch?.body ?? ""}
                          onChange={(e) =>
                            setEditingPitch((prev) =>
                              prev
                                ? { ...prev, body: e.target.value }
                                : null
                            )
                          }
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button
                        onClick={() => {
                          if (editingPitch) {
                            updateMutation.mutate({
                              pitchId: editingPitch.id,
                              subject: editingPitch.subject,
                              body: editingPitch.body,
                            });
                          }
                        }}
                        disabled={updateMutation.isPending}
                      >
                        {updateMutation.isPending ? "Saving..." : "Save Changes"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              )}
              {status === "draft" && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={() =>
                    deleteMutation.mutate({ pitchId: pitch.id })
                  }
                  disabled={deleteMutation.isPending}
                >
                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                </Button>
              )}
            </div>
          </div>
        </CardFooter>
      </Card>
    );
  }

  function renderPitchList(items: typeof pitches, emptyMessage: string) {
    if (items.length === 0) {
      return (
        <div className="py-8 text-center text-sm text-muted-foreground">
          {emptyMessage}
        </div>
      );
    }
    return (
      <div className="space-y-4">{items.map((p) => renderPitchCard(p))}</div>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Pitches</h1>
          <p className="text-muted-foreground">
            Manage your AI-generated outreach emails to brands.
          </p>
        </div>
        <div className="flex items-center justify-center py-12">
          <div className="text-sm text-muted-foreground">
            Loading pitches...
          </div>
        </div>
      </div>
    );
  }

  if (pitches.length === 0) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Pitches</h1>
          <p className="text-muted-foreground">
            Manage your AI-generated outreach emails to brands.
          </p>
        </div>

        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
              <Send className="h-6 w-6 text-muted-foreground" />
            </div>
            <CardTitle>No pitches yet</CardTitle>
            <CardDescription>
              Go to the Brands page and approve a match to generate your first
              AI-crafted pitch email.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <p className="mb-4 text-sm text-muted-foreground">
              All outreach requires your approval before sending. You stay in
              control.
            </p>
            <Button variant="outline" size="sm" render={<a href="/brands" />}>
              <ArrowRight className="h-3.5 w-3.5" />
              View Brand Matches
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Pitches</h1>
        <p className="text-muted-foreground">
          Manage your AI-generated outreach emails to brands.
        </p>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card size="sm">
          <CardContent className="text-center">
            <p className="text-2xl font-bold">{pitches.length}</p>
            <p className="text-xs text-muted-foreground">Total Pitches</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent className="text-center">
            <p className="text-2xl font-bold">{draftPitches.length}</p>
            <p className="text-xs text-muted-foreground">Drafts</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent className="text-center">
            <p className="text-2xl font-bold">{approvedPitches.length}</p>
            <p className="text-xs text-muted-foreground">Approved</p>
          </CardContent>
        </Card>
        <Card size="sm">
          <CardContent className="text-center">
            <p className="text-2xl font-bold">{sentPitches.length}</p>
            <p className="text-xs text-muted-foreground">Sent</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs by status */}
      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">
            All ({pitches.length})
          </TabsTrigger>
          <TabsTrigger value="draft">
            <Clock className="h-3.5 w-3.5" />
            Drafts ({draftPitches.length})
          </TabsTrigger>
          <TabsTrigger value="approved">
            <CheckCircle className="h-3.5 w-3.5" />
            Approved ({approvedPitches.length})
          </TabsTrigger>
          <TabsTrigger value="sent">
            <MailCheck className="h-3.5 w-3.5" />
            Sent ({sentPitches.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="all">
          {renderPitchList(pitches, "No pitches found.")}
        </TabsContent>
        <TabsContent value="draft">
          {renderPitchList(
            draftPitches,
            "No drafts. Generate a pitch from the Brands page."
          )}
        </TabsContent>
        <TabsContent value="approved">
          {renderPitchList(
            approvedPitches,
            "No approved pitches. Approve a draft to move it here."
          )}
        </TabsContent>
        <TabsContent value="sent">
          {renderPitchList(sentPitches, "No sent pitches yet.")}
        </TabsContent>
      </Tabs>
    </div>
  );
}
