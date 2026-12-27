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

export interface PitchInput {
  brand: {
    name: string;
    website: string | null;
    industry: string | null;
    category: string | null;
  };
  channel: {
    title: string;
    subscriber_count: number;
    view_count: number;
    custom_url: string | null;
  };
  contentAnalysis: {
    niche: string;
    topics: string[];
    content_style: string;
    audience_indicators: {
      likely_age: string;
      likely_interests: string[];
      likely_income: string;
    };
  } | null;
  rateRecommendation: {
    integration: { low: number; mid: number; high: number };
    dedicated_video: { low: number; mid: number; high: number };
  } | null;
  matchScore: number;
}

export interface PitchOutput {
  subject: string;
  body: string;
}

/**
 * Generate a personalized sponsorship pitch email using Claude Sonnet.
 * Produces a professional, compelling email that references the creator's
 * content and explains why they are a strong fit for the brand.
 */
export async function generatePitch(input: PitchInput): Promise<PitchOutput> {
  const anthropic = getClient();

  const channelStats = [
    `${input.channel.subscriber_count.toLocaleString()} subscribers`,
    `${input.channel.view_count.toLocaleString()} total views`,
  ].join(", ");

  const contentContext = input.contentAnalysis
    ? `Content niche: ${input.contentAnalysis.niche}
Content style: ${input.contentAnalysis.content_style}
Key topics: ${input.contentAnalysis.topics.slice(0, 8).join(", ")}
Audience profile: ${input.contentAnalysis.audience_indicators.likely_age} age range, ${input.contentAnalysis.audience_indicators.likely_income} income, interests in ${input.contentAnalysis.audience_indicators.likely_interests.slice(0, 5).join(", ")}`
    : "Content analysis not available — use channel name and stats to personalize.";

  const rateContext = input.rateRecommendation
    ? `Suggested integration rate: $${input.rateRecommendation.integration.mid.toLocaleString()}
Suggested dedicated video rate: $${input.rateRecommendation.dedicated_video.mid.toLocaleString()}`
    : "Rate data not available — suggest discussing rates in a follow-up.";

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 2048,
    messages: [
      {
        role: "user",
        content: `You are a sponsorship outreach specialist helping a YouTube creator pitch a brand for a potential partnership. Write a professional, personalized cold outreach email.

CREATOR INFO:
- Channel: ${input.channel.title}${input.channel.custom_url ? ` (${input.channel.custom_url})` : ""}
- Stats: ${channelStats}

CONTENT PROFILE:
${contentContext}

BRAND INFO:
- Brand: ${input.brand.name}
- Website: ${input.brand.website || "unknown"}
- Industry: ${input.brand.industry || "unknown"}
- Category: ${input.brand.category || "unknown"}

MATCH SCORE: ${input.matchScore}/100

RATE GUIDANCE:
${rateContext}

INSTRUCTIONS:
1. Write an email subject line (compelling, not spammy, under 60 characters)
2. Write the email body with:
   - A hook referencing a specific aspect of the brand that connects to the creator's content
   - Brief creator introduction with standout metrics
   - Clear value proposition: why this partnership benefits the brand
   - Suggested integration format (dedicated video, integration, or mention) based on the brand fit
   - A soft rate mention or invitation to discuss rates
   - Professional sign-off
3. Tone: confident but not pushy, professional but personable
4. Length: 150-250 words for the body
5. DO NOT use generic filler. Every sentence should be specific and purposeful.
6. DO NOT include "[Your Name]" or similar placeholders — end with a simple sign-off line.

Return your response as JSON with exactly two keys:
{
  "subject": "the email subject line",
  "body": "the full email body text"
}

Return ONLY valid JSON, no markdown or explanation.`,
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
    const result = JSON.parse(cleaned) as PitchOutput;
    return {
      subject: result.subject || "Partnership Opportunity",
      body: result.body || "",
    };
  } catch {
    // Fallback: try to extract subject and body from text
    return {
      subject: `Partnership Opportunity — ${input.channel.title} x ${input.brand.name}`,
      body: text,
    };
  }
}

export interface FollowUpInput {
  originalPitch: {
    subject: string;
    body: string;
  };
  brand: {
    name: string;
    industry: string | null;
  };
  channel: {
    title: string;
  };
  attemptNumber: number;
}

/**
 * Generate a follow-up email for a pitch that hasn't received a response.
 * Adjusts tone and approach based on the follow-up attempt number.
 */
export async function generateFollowUp(
  input: FollowUpInput
): Promise<PitchOutput> {
  const anthropic = getClient();

  const toneGuidance =
    input.attemptNumber === 1
      ? "Friendly bump — reference the original email, add one new data point or angle."
      : input.attemptNumber === 2
        ? "Final follow-up — brief, direct, offer to connect via a different channel or time."
        : "Breakup email — short, gracious, leave the door open for future collaboration.";

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 1024,
    messages: [
      {
        role: "user",
        content: `Write a follow-up email for a sponsorship pitch that hasn't received a response.

ORIGINAL EMAIL:
Subject: ${input.originalPitch.subject}
Body: ${input.originalPitch.body}

CONTEXT:
- Brand: ${input.brand.name} (${input.brand.industry || "unknown industry"})
- Creator channel: ${input.channel.title}
- This is follow-up #${input.attemptNumber}

TONE GUIDANCE: ${toneGuidance}

INSTRUCTIONS:
1. Keep it shorter than the original (75-150 words)
2. Reference the original email naturally
3. Add value — a new angle, recent achievement, or timely hook
4. Clear call to action
5. No desperation or guilt-tripping

Return your response as JSON:
{
  "subject": "Re: original subject or new angle",
  "body": "the follow-up email body"
}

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
    const result = JSON.parse(cleaned) as PitchOutput;
    return {
      subject: result.subject || `Re: ${input.originalPitch.subject}`,
      body: result.body || "",
    };
  } catch {
    return {
      subject: `Re: ${input.originalPitch.subject}`,
      body: text,
    };
  }
}
