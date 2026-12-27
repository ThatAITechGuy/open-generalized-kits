"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Youtube, Target, Send, TrendingUp } from "lucide-react";
import { trpc } from "@/lib/trpc";
import {
  ConnectChannel,
  ChannelCard,
} from "@/components/dashboard/connect-channel";
import { ChannelAudit } from "@/components/dashboard/channel-audit";
import type { ContentAnalysis, RateRecommendation } from "@/lib/anthropic";

export default function DashboardPage() {
  const [auditData, setAuditData] = useState<{
    analysis: ContentAnalysis;
    rates: RateRecommendation;
    stats: {
      videosAnalyzed: number;
      avgViews: number;
      engagementRate: number;
      subscriberCount: number;
    };
  } | null>(null);

  const utils = trpc.useUtils();
  const channelQuery = trpc.channels.get.useQuery();
  const generateMatches = trpc.brands.generateMatches.useMutation();
  const syncMutation = trpc.channels.syncVideos.useMutation({
    onSuccess: (data) => {
      utils.channels.get.invalidate();
      alert(
        `Synced ${data.synced} videos, fetched ${data.transcripts} transcripts.`
      );
    },
  });
  const analyzeMutation = trpc.channels.analyzeContent.useMutation({
    onSuccess: (data) => {
      setAuditData(data);
      // Auto-generate brand matches after analysis
      generateMatches.mutate({
        analysisJson: JSON.stringify(data.analysis),
      });
    },
  });

  const channel = channelQuery.data;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Welcome to SponsorAgent
        </h1>
        <p className="text-muted-foreground">
          Your AI-powered sponsorship management dashboard.
        </p>
      </div>

      {/* Quick Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Brand Matches
            </CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-muted-foreground">
              {channel
                ? "Analyze content to get matches"
                : "Connect your channel to get matches"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">
              Active Pitches
            </CardTitle>
            <Send className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-muted-foreground">No pitches sent yet</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Open Deals</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-muted-foreground">
              No deals in pipeline
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Revenue</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">$0</div>
            <p className="text-xs text-muted-foreground">
              Total from closed deals
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Channel Section */}
      {channel ? (
        <ChannelCard
          channel={channel}
          onSync={() => syncMutation.mutate()}
          onAnalyze={() => analyzeMutation.mutate()}
          isSyncing={syncMutation.isPending}
          isAnalyzing={analyzeMutation.isPending}
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Get Started</CardTitle>
            <CardDescription>
              Complete these steps to start landing sponsorships.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center gap-4 rounded-lg border p-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-100 dark:bg-red-900/30">
                  <Youtube className="h-5 w-5 text-red-600" />
                </div>
                <div className="flex-1">
                  <h3 className="font-medium">
                    Connect Your YouTube Channel
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Link your channel so we can analyze your content and find
                    matching brands.
                  </p>
                </div>
                <Badge variant="outline">Step 1</Badge>
                <ConnectChannel
                  onConnected={() => utils.channels.get.invalidate()}
                />
              </div>
              <div className="flex items-center gap-4 rounded-lg border p-4 opacity-60">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-100 dark:bg-indigo-900/30">
                  <Target className="h-5 w-5 text-indigo-600" />
                </div>
                <div className="flex-1">
                  <h3 className="font-medium">Review Brand Matches</h3>
                  <p className="text-sm text-muted-foreground">
                    Browse AI-curated brands that fit your channel and audience.
                  </p>
                </div>
                <Badge variant="outline">Step 2</Badge>
              </div>
              <div className="flex items-center gap-4 rounded-lg border p-4 opacity-60">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-900/30">
                  <Send className="h-5 w-5 text-emerald-600" />
                </div>
                <div className="flex-1">
                  <h3 className="font-medium">Send Your First Pitch</h3>
                  <p className="text-sm text-muted-foreground">
                    Use AI to generate a personalized pitch and send it to a
                    brand contact.
                  </p>
                </div>
                <Badge variant="outline">Step 3</Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Analysis Error */}
      {analyzeMutation.isError && (
        <Card className="border-destructive">
          <CardContent className="pt-6">
            <p className="text-sm text-destructive">
              {analyzeMutation.error.message}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Sync Error */}
      {syncMutation.isError && (
        <Card className="border-destructive">
          <CardContent className="pt-6">
            <p className="text-sm text-destructive">
              {syncMutation.error.message}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Channel Audit Results */}
      {auditData && (
        <div>
          <h2 className="mb-4 text-xl font-bold">Your Channel Audit</h2>
          <ChannelAudit
            analysis={auditData.analysis}
            rates={auditData.rates}
            stats={auditData.stats}
          />
        </div>
      )}
    </div>
  );
}
