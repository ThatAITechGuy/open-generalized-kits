import Anthropic from "@anthropic-ai/sdk";

let client: Anthropic | null = null;

function getClient(): Anthropic {
  if (!client) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
    client = new Anthropic({ apiKey });
  }
  return client;
}

/**
 * Analyze video transcripts to extract content intelligence.
 * Uses Claude Haiku for cost efficiency (~$0.055 per 50-video batch).
 */
export async function analyzeContentBatch(
  videos: {
    title: string;
    description: string | null;
    transcript: string | null;
    viewCount: number;
  }[]
): Promise<ContentAnalysis> {
  const anthropic = getClient();

  // Build a condensed representation of the videos
  const videoSummaries = videos
    .map((v, i) => {
      const transcript = v.transcript
        ? v.transcript.slice(0, 2000) // Limit per video to control token usage
        : "(no transcript available)";
      return `Video ${i + 1}: "${v.title}" (${v.viewCount.toLocaleString()} views)
Description: ${(v.description || "").slice(0, 300)}
Transcript excerpt: ${transcript}`;
    })
    .join("\n\n---\n\n");

  const message = await anthropic.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 4096,
    messages: [
      {
        role: "user",
        content: `Analyze these YouTube videos from a single creator's channel. Extract the following information and return it as JSON:

1. **niche** — The primary content niche (e.g., "tech reviews", "gaming", "cooking", "personal finance", "fitness")
2. **sub_niches** — Array of 2-5 sub-categories
3. **topics** — Array of 10-20 recurring topics/themes
4. **brand_mentions** — Array of objects: { "brand": "Name", "mentions": count, "context": "how they mention it" }. Only include brands mentioned 2+ times or featured prominently.
5. **products_featured** — Array of products/categories shown or discussed (e.g., "gaming headsets", "protein powder")
6. **content_style** — One of: "educational", "entertainment", "review", "vlog", "tutorial", "commentary", "news"
7. **audience_indicators** — Object: { "likely_age": "range", "likely_interests": ["list"], "likely_income": "low/medium/high" }
8. **sponsorship_readiness** — Score 1-10 with brief explanation
9. **existing_sponsors** — Array of brands that appear to already sponsor this creator (based on disclosure patterns like "sponsored by", "thanks to", "partner")
10. **recommended_brand_categories** — Array of 5-10 brand categories that would be a natural fit

Videos to analyze:

${videoSummaries}

Return ONLY valid JSON, no markdown or explanation.`,
      },
    ],
  });

  const text =
    message.content[0].type === "text" ? message.content[0].text : "";

  try {
    // Try to parse the JSON, handling potential markdown wrapping
    const cleaned = text
      .replace(/```json\n?/g, "")
      .replace(/```\n?/g, "")
      .trim();
    return JSON.parse(cleaned) as ContentAnalysis;
  } catch {
    // If parsing fails, return a minimal result
    return {
      niche: "unknown",
      sub_niches: [],
      topics: [],
      brand_mentions: [],
      products_featured: [],
      content_style: "unknown",
      audience_indicators: {
        likely_age: "unknown",
        likely_interests: [],
        likely_income: "unknown",
      },
      sponsorship_readiness: 0,
      existing_sponsors: [],
      recommended_brand_categories: [],
    };
  }
}

export interface BrandMention {
  brand: string;
  mentions: number;
  context: string;
}

export interface ContentAnalysis {
  niche: string;
  sub_niches: string[];
  topics: string[];
  brand_mentions: BrandMention[];
  products_featured: string[];
  content_style: string;
  audience_indicators: {
    likely_age: string;
    likely_interests: string[];
    likely_income: string;
  };
  sponsorship_readiness: number;
  existing_sponsors: string[];
  recommended_brand_categories: string[];
}

/**
 * Generate a rate recommendation based on channel metrics and niche.
 */
export async function generateRateRecommendation(
  channel: {
    subscriberCount: number;
    avgViews: number;
    engagementRate: number;
    niche: string;
  }
): Promise<RateRecommendation> {
  const anthropic = getClient();

  const message = await anthropic.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 1024,
    messages: [
      {
        role: "user",
        content: `You are a sponsorship pricing expert. Based on these YouTube channel metrics, recommend sponsorship rates.

Channel metrics:
- Subscribers: ${channel.subscriberCount.toLocaleString()}
- Average views per video: ${channel.avgViews.toLocaleString()}
- Engagement rate: ${(channel.engagementRate * 100).toFixed(1)}%
- Niche: ${channel.niche}

Provide rate recommendations in JSON format:
{
  "dedicated_video": { "low": number, "mid": number, "high": number },
  "integration": { "low": number, "mid": number, "high": number },
  "mention": { "low": number, "mid": number, "high": number },
  "whitelisting_addon_percent": number,
  "exclusivity_addon_percent": number,
  "estimated_annual_potential": { "low": number, "high": number },
  "niche_multiplier": number,
  "reasoning": "brief explanation"
}

Use current 2026 YouTube sponsorship market rates. Niche multipliers: finance/business 8-12x, tech 3-5x, beauty 2-3x, gaming 1-2x, lifestyle 2-3x.

Return ONLY valid JSON.`,
      },
    ],
  });

  const text =
    message.content[0].type === "text" ? message.content[0].text : "";

  try {
    const cleaned = text
      .replace(/```json\n?/g, "")
      .replace(/```\n?/g, "")
      .trim();
    return JSON.parse(cleaned) as RateRecommendation;
  } catch {
    // Fallback: rough CPM-based estimate
    const cpm = channel.niche === "finance" ? 30 : channel.niche === "tech" ? 15 : 8;
    const baseRate = Math.round((channel.avgViews / 1000) * cpm);
    return {
      dedicated_video: { low: baseRate * 2, mid: baseRate * 3, high: baseRate * 4 },
      integration: { low: baseRate, mid: baseRate * 1.5, high: baseRate * 2 },
      mention: { low: baseRate * 0.3, mid: baseRate * 0.5, high: baseRate * 0.7 },
      whitelisting_addon_percent: 30,
      exclusivity_addon_percent: 50,
      estimated_annual_potential: { low: baseRate * 8, high: baseRate * 24 },
      niche_multiplier: 1,
      reasoning: "Fallback estimate based on CPM averages.",
    };
  }
}

export interface RateRange {
  low: number;
  mid: number;
  high: number;
}

export interface RateRecommendation {
  dedicated_video: RateRange;
  integration: RateRange;
  mention: RateRange;
  whitelisting_addon_percent: number;
  exclusivity_addon_percent: number;
  estimated_annual_potential: { low: number; high: number };
  niche_multiplier: number;
  reasoning: string;
}
