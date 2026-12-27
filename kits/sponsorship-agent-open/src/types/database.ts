export type BudgetTier = "small" | "medium" | "large" | "enterprise";

export type PitchStatus = "draft" | "approved" | "sent" | "bounced";

export type DealStage =
  | "researching"
  | "drafting"
  | "sent"
  | "follow_up"
  | "responded"
  | "negotiating"
  | "closed_won"
  | "closed_lost";

export type MatchStatus = "pending" | "approved" | "rejected" | "pitched";

export interface User {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Channel {
  id: string;
  user_id: string;
  youtube_channel_id: string;
  title: string;
  description: string | null;
  subscriber_count: number;
  video_count: number;
  view_count: number;
  thumbnail_url: string | null;
  custom_url: string | null;
  connected_at: string;
  last_synced_at: string | null;
}

export interface Video {
  id: string;
  channel_id: string;
  youtube_video_id: string;
  title: string;
  description: string | null;
  published_at: string;
  view_count: number;
  like_count: number;
  comment_count: number;
  duration_seconds: number;
  thumbnail_url: string | null;
  transcript: string | null;
  analyzed_at: string | null;
}

export interface Brand {
  id: string;
  name: string;
  website: string | null;
  industry: string | null;
  category: string | null;
  logo_url: string | null;
  estimated_budget_tier: BudgetTier | null;
  sponsorship_active: boolean;
  created_at: string;
}

export interface BrandContact {
  id: string;
  brand_id: string;
  name: string;
  email: string;
  title: string | null;
  linkedin_url: string | null;
  confidence_score: number | null;
  source: string | null;
  verified_at: string | null;
}

export interface Match {
  id: string;
  channel_id: string;
  brand_id: string;
  score: number;
  niche_score: number | null;
  affinity_score: number | null;
  size_score: number | null;
  engagement_score: number | null;
  recency_score: number | null;
  status: MatchStatus;
  created_at: string;
}

export interface Pitch {
  id: string;
  match_id: string;
  user_id: string;
  subject: string;
  body: string;
  tone: string | null;
  status: PitchStatus;
  sent_at: string | null;
  opened_at: string | null;
  replied_at: string | null;
  created_at: string;
}

export interface Deal {
  id: string;
  pitch_id: string;
  user_id: string;
  brand_id: string;
  stage: DealStage;
  rate_proposed: number | null;
  rate_offered: number | null;
  rate_final: number | null;
  integration_type: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}
