"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Search,
  ExternalLink,
  ThumbsUp,
  ThumbsDown,
  Target,
} from "lucide-react";
import { trpc } from "@/lib/trpc";

function ScoreBar({ score, max, label }: { score: number; max: number; label: string }) {
  const pct = Math.round((score / max) * 100);
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-20 text-muted-foreground">{label}</span>
      <div className="h-1.5 flex-1 rounded-full bg-muted">
        <div
          className="h-1.5 rounded-full bg-indigo-500"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="w-6 text-right text-muted-foreground">{score}</span>
    </div>
  );
}

function ScoreBadge({ score }: { score: number }) {
  const color =
    score >= 70
      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300"
      : score >= 40
      ? "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300"
      : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400";

  return (
    <span className={`inline-flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold ${color}`}>
      {score}
    </span>
  );
}

export default function BrandsPage() {
  const [search, setSearch] = useState("");

  const matchesQuery = trpc.brands.getSavedMatches.useQuery();
  const updateStatus = trpc.brands.updateMatchStatus.useMutation({
    onSuccess: () => matchesQuery.refetch(),
  });

  const matches = matchesQuery.data?.matches ?? [];
  const filteredMatches = search
    ? matches.filter((m: Record<string, unknown>) => {
        const brand = m.brands as Record<string, string> | null;
        return brand?.name?.toLowerCase().includes(search.toLowerCase()) ||
               brand?.industry?.toLowerCase().includes(search.toLowerCase()) ||
               brand?.category?.toLowerCase().includes(search.toLowerCase());
      })
    : matches;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Brand Matches</h1>
        <p className="text-muted-foreground">
          AI-curated brands that fit your channel and content.
        </p>
      </div>

      {matches.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-muted">
              <Target className="h-7 w-7 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-medium">No brand matches yet</h3>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Connect your YouTube channel and run a content analysis from the
              Dashboard to generate brand matches.
            </p>
            <Button className="mt-4" onClick={() => window.location.href = "/dashboard"}>
              Go to Dashboard
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Search + Stats */}
          <div className="flex items-center gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search brands by name, industry, or category..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Badge variant="secondary" className="whitespace-nowrap">
              {matches.length} matches
            </Badge>
          </div>

          {/* Match Cards */}
          <div className="grid gap-4">
            {filteredMatches.map((match: Record<string, unknown>) => {
              const brand = match.brands as Record<string, string> | null;
              if (!brand) return null;

              return (
                <Card key={match.id as string}>
                  <CardContent className="flex items-start gap-4 pt-6">
                    {/* Score */}
                    <ScoreBadge score={match.score as number} />

                    {/* Brand Info */}
                    <div className="flex-1 space-y-3">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{brand.name}</h3>
                        {brand.website && (
                          <a
                            href={brand.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-muted-foreground hover:text-foreground"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <Badge variant="outline" className="ml-auto text-xs">
                          {brand.category || brand.industry}
                        </Badge>
                        {(match.status as string) === "approved" && (
                          <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300">
                            Approved
                          </Badge>
                        )}
                        {(match.status as string) === "rejected" && (
                          <Badge variant="secondary">Rejected</Badge>
                        )}
                      </div>

                      {/* Score Breakdown */}
                      <div className="grid gap-1.5 sm:grid-cols-5">
                        <ScoreBar score={match.niche_score as number} max={30} label="Niche" />
                        <ScoreBar score={match.affinity_score as number} max={25} label="Affinity" />
                        <ScoreBar score={match.size_score as number} max={20} label="Size fit" />
                        <ScoreBar score={match.engagement_score as number} max={15} label="Engagement" />
                        <ScoreBar score={match.recency_score as number} max={10} label="Active" />
                      </div>
                    </div>

                    {/* Actions */}
                    {(match.status as string) === "pending" && (
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            updateStatus.mutate({
                              matchId: match.id as string,
                              status: "approved",
                            })
                          }
                          disabled={updateStatus.isPending}
                          title="Approve match"
                        >
                          <ThumbsUp className="h-4 w-4 text-emerald-600" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            updateStatus.mutate({
                              matchId: match.id as string,
                              status: "rejected",
                            })
                          }
                          disabled={updateStatus.isPending}
                          title="Reject match"
                        >
                          <ThumbsDown className="h-4 w-4 text-zinc-400" />
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
