"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { ContentAnalysis, RateRecommendation } from "@/lib/anthropic";

interface AuditProps {
  analysis: ContentAnalysis;
  rates: RateRecommendation;
  stats: {
    videosAnalyzed: number;
    avgViews: number;
    engagementRate: number;
    subscriberCount: number;
  };
}

export function ChannelAudit({ analysis, rates, stats }: AuditProps) {
  const formatMoney = (n: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(n);

  return (
    <div className="space-y-6">
      {/* Sponsorship Readiness Score */}
      <Card>
        <CardHeader>
          <CardTitle>Sponsorship Readiness</CardTitle>
          <CardDescription>
            Based on analysis of {stats.videosAnalyzed} videos
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-6">
            <div className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-indigo-500 text-3xl font-bold text-indigo-600">
              {analysis.sponsorship_readiness}
            </div>
            <div className="flex-1">
              <p className="font-medium">
                {analysis.sponsorship_readiness >= 8
                  ? "Excellent — You're ready for premium brand deals"
                  : analysis.sponsorship_readiness >= 6
                  ? "Good — Strong foundation for sponsorships"
                  : analysis.sponsorship_readiness >= 4
                  ? "Growing — A few improvements will boost your appeal"
                  : "Building — Focus on content consistency and engagement"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Niche: <strong className="capitalize">{analysis.niche}</strong>{" "}
                | Style:{" "}
                <strong className="capitalize">{analysis.content_style}</strong>
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Rate Recommendations */}
      <Card>
        <CardHeader>
          <CardTitle>What You Should Charge</CardTitle>
          <CardDescription>
            Based on {stats.subscriberCount.toLocaleString()} subscribers,{" "}
            {stats.avgViews.toLocaleString()} avg views, and {analysis.niche}{" "}
            niche rates
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border p-4 text-center">
              <p className="text-sm text-muted-foreground">Dedicated Video</p>
              <p className="mt-1 text-2xl font-bold text-emerald-600">
                {formatMoney(rates.dedicated_video.mid)}
              </p>
              <p className="text-xs text-muted-foreground">
                Range: {formatMoney(rates.dedicated_video.low)} -{" "}
                {formatMoney(rates.dedicated_video.high)}
              </p>
            </div>
            <div className="rounded-lg border p-4 text-center">
              <p className="text-sm text-muted-foreground">Integration</p>
              <p className="mt-1 text-2xl font-bold text-emerald-600">
                {formatMoney(rates.integration.mid)}
              </p>
              <p className="text-xs text-muted-foreground">
                Range: {formatMoney(rates.integration.low)} -{" "}
                {formatMoney(rates.integration.high)}
              </p>
            </div>
            <div className="rounded-lg border p-4 text-center">
              <p className="text-sm text-muted-foreground">Mention</p>
              <p className="mt-1 text-2xl font-bold text-emerald-600">
                {formatMoney(rates.mention.mid)}
              </p>
              <p className="text-xs text-muted-foreground">
                Range: {formatMoney(rates.mention.low)} -{" "}
                {formatMoney(rates.mention.high)}
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-lg bg-emerald-50 p-4 dark:bg-emerald-950/20">
            <p className="text-sm font-medium text-emerald-800 dark:text-emerald-300">
              Estimated Annual Sponsorship Potential:{" "}
              {formatMoney(rates.estimated_annual_potential.low)} -{" "}
              {formatMoney(rates.estimated_annual_potential.high)}
            </p>
            <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">
              Don't forget: Whitelisting adds +{rates.whitelisting_addon_percent}
              %, exclusivity adds +{rates.exclusivity_addon_percent}%
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Brand Mentions Found */}
      {analysis.brand_mentions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Brands Already in Your Content</CardTitle>
            <CardDescription>
              These brands appear in your videos — warm outreach targets
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {analysis.brand_mentions.map((mention, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between rounded-lg border p-3"
                >
                  <div>
                    <p className="font-medium">{mention.brand}</p>
                    <p className="text-sm text-muted-foreground">
                      {mention.context}
                    </p>
                  </div>
                  <Badge variant="secondary">
                    {mention.mentions} mentions
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Content Topics */}
      <Card>
        <CardHeader>
          <CardTitle>Your Content Profile</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <p className="mb-2 text-sm font-medium">Sub-niches</p>
            <div className="flex flex-wrap gap-2">
              {analysis.sub_niches.map((niche, i) => (
                <Badge key={i} variant="outline">
                  {niche}
                </Badge>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-medium">Key Topics</p>
            <div className="flex flex-wrap gap-2">
              {analysis.topics.slice(0, 12).map((topic, i) => (
                <Badge key={i} variant="secondary">
                  {topic}
                </Badge>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-medium">Products/Categories Featured</p>
            <div className="flex flex-wrap gap-2">
              {analysis.products_featured.map((product, i) => (
                <Badge key={i} variant="outline">
                  {product}
                </Badge>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-medium">
              Recommended Brand Categories
            </p>
            <div className="flex flex-wrap gap-2">
              {analysis.recommended_brand_categories.map((cat, i) => (
                <Badge
                  key={i}
                  className="bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300"
                >
                  {cat}
                </Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Existing Sponsors */}
      {analysis.existing_sponsors.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Existing Sponsors Detected</CardTitle>
            <CardDescription>
              Brands that appear to already sponsor your content
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {analysis.existing_sponsors.map((sponsor, i) => (
                <Badge key={i} variant="outline">
                  {sponsor}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
