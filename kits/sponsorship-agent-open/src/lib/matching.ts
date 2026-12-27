import type { ContentAnalysis } from "./anthropic";

interface BrandRow {
  id: string;
  name: string;
  website: string | null;
  industry: string | null;
  category: string | null;
  estimated_budget_tier: string | null;
  sponsorship_active: boolean;
}

interface ChannelData {
  subscriber_count: number;
  view_count: number;
  video_count: number;
}

export interface BrandMatch {
  brand_id: string;
  brand_name: string;
  brand_website: string | null;
  brand_industry: string | null;
  brand_category: string | null;
  score: number;
  niche_score: number;
  affinity_score: number;
  size_score: number;
  engagement_score: number;
  recency_score: number;
  match_reasons: string[];
}

/**
 * Niche-to-brand-category mapping for scoring niche alignment.
 * Higher weight = stronger fit.
 */
const NICHE_CATEGORY_MAP: Record<string, string[]> = {
  "tech": ["VPN/Security", "Security", "Privacy", "Website Builder", "E-commerce", "Productivity", "Design", "Writing Tool", "Browser Extension", "Electronics", "Phone Cases", "Audio", "Identity Protection"],
  "tech reviews": ["VPN/Security", "Security", "Privacy", "Electronics", "Phone Cases", "Audio", "Peripherals", "Accessories"],
  "gaming": ["Peripherals", "Furniture", "Mobile Games", "Games", "Audio", "Accessories", "VPN/Security"],
  "personal finance": ["Investing", "Trading", "Cashback", "Recruiting", "CRM/Marketing", "Professional Network"],
  "finance": ["Investing", "Trading", "Cashback", "Recruiting", "CRM/Marketing", "Professional Network"],
  "fitness": ["Supplements", "Nutrition", "Grooming", "Sleep Tech", "Mattress", "Meal Kits", "Meal Delivery"],
  "health": ["Supplements", "Nutrition", "Mental Health", "Hair Loss", "Sleep Tech", "Mattress", "Grooming"],
  "cooking": ["Meal Kits", "Meal Delivery", "Cereal", "Nutrition"],
  "food": ["Meal Kits", "Meal Delivery", "Cereal", "Nutrition"],
  "beauty": ["Hair Care", "Grooming", "Soap/Grooming", "Deodorant", "Phone Cases"],
  "lifestyle": ["Watches", "Wallets", "Home Decor", "Accessories", "Phone Cases", "Mattress", "Sleep Tech"],
  "vlog": ["Watches", "Wallets", "Accessories", "Phone Cases", "Grooming", "Deodorant", "Meal Kits"],
  "education": ["Learning Platform", "Streaming", "Writing Tool", "Productivity", "Design"],
  "science": ["Learning Platform", "Streaming", "Supplements"],
  "entertainment": ["Audiobooks", "Tickets", "Streaming", "Mobile Games", "Games"],
  "commentary": ["VPN/Security", "Browser Extension", "Cashback", "Audiobooks"],
  "news": ["VPN/Security", "Privacy", "Identity Protection"],
};

/**
 * Brand budget tiers and what creator sizes they typically sponsor.
 */
const BUDGET_SIZE_FIT: Record<string, { minSubs: number; maxSubs: number }> = {
  small: { minSubs: 1_000, maxSubs: 50_000 },
  medium: { minSubs: 10_000, maxSubs: 200_000 },
  large: { minSubs: 25_000, maxSubs: 1_000_000 },
  enterprise: { minSubs: 10_000, maxSubs: 10_000_000 },
};

/**
 * Score how well a brand matches a creator's channel.
 *
 * Scoring breakdown (100 points total):
 *   - Niche alignment:     0-30 points
 *   - Brand affinity:      0-25 points (brand mentioned in content)
 *   - Size fit:            0-20 points
 *   - Engagement quality:  0-15 points
 *   - Recency bonus:       0-10 points (brand is actively sponsoring)
 */
export function scoreBrandMatch(
  brand: BrandRow,
  channel: ChannelData,
  analysis: ContentAnalysis
): BrandMatch {
  const reasons: string[] = [];
  let nicheScore = 0;
  let affinityScore = 0;
  let sizeScore = 0;
  let engagementScore = 0;
  let recencyScore = 0;

  // --- Niche Alignment (0-30) ---
  const nicheKey = analysis.niche.toLowerCase();
  const relevantCategories =
    NICHE_CATEGORY_MAP[nicheKey] ||
    // Try matching sub-niches
    analysis.sub_niches.reduce<string[]>((acc, sn) => {
      const cats = NICHE_CATEGORY_MAP[sn.toLowerCase()];
      return cats ? [...acc, ...cats] : acc;
    }, []);

  if (brand.category && relevantCategories.includes(brand.category)) {
    nicheScore = 30;
    reasons.push(`Strong niche fit: ${brand.category} matches ${analysis.niche} content`);
  } else if (brand.industry && analysis.recommended_brand_categories.some(
    (cat) => cat.toLowerCase().includes(brand.industry!.toLowerCase()) ||
             brand.industry!.toLowerCase().includes(cat.toLowerCase())
  )) {
    nicheScore = 20;
    reasons.push(`Industry alignment: ${brand.industry} is a recommended category`);
  } else if (brand.category && analysis.recommended_brand_categories.some(
    (cat) => cat.toLowerCase().includes(brand.category!.toLowerCase())
  )) {
    nicheScore = 15;
    reasons.push(`Category match with recommendations`);
  }

  // --- Brand Affinity (0-25) ---
  const brandNameLower = brand.name.toLowerCase();
  const mentionedBrand = analysis.brand_mentions.find(
    (m) => m.brand.toLowerCase().includes(brandNameLower) ||
           brandNameLower.includes(m.brand.toLowerCase())
  );

  if (mentionedBrand) {
    if (mentionedBrand.mentions >= 5) {
      affinityScore = 25;
      reasons.push(`You mentioned ${brand.name} ${mentionedBrand.mentions} times — strong organic affinity`);
    } else if (mentionedBrand.mentions >= 2) {
      affinityScore = 18;
      reasons.push(`You mentioned ${brand.name} ${mentionedBrand.mentions} times in your content`);
    } else {
      affinityScore = 10;
      reasons.push(`${brand.name} appears in your content`);
    }
  } else if (analysis.existing_sponsors.some(
    (s) => s.toLowerCase().includes(brandNameLower)
  )) {
    affinityScore = 15;
    reasons.push(`${brand.name} has previously sponsored your content`);
  } else if (analysis.products_featured.some(
    (p) => p.toLowerCase().includes(brandNameLower) ||
           (brand.category && p.toLowerCase().includes(brand.category.toLowerCase()))
  )) {
    affinityScore = 8;
    reasons.push(`You feature products in ${brand.name}'s category`);
  }

  // --- Size Fit (0-20) ---
  const budgetFit = BUDGET_SIZE_FIT[brand.estimated_budget_tier || "medium"];
  if (budgetFit) {
    if (
      channel.subscriber_count >= budgetFit.minSubs &&
      channel.subscriber_count <= budgetFit.maxSubs
    ) {
      sizeScore = 20;
      reasons.push(`Your channel size fits ${brand.name}'s typical sponsorship range`);
    } else if (channel.subscriber_count >= budgetFit.minSubs * 0.5) {
      sizeScore = 10;
    }
  }

  // --- Engagement Quality (0-15) ---
  const avgViews = channel.video_count > 0
    ? channel.view_count / channel.video_count
    : 0;
  const viewToSubRatio = channel.subscriber_count > 0
    ? avgViews / channel.subscriber_count
    : 0;

  if (viewToSubRatio >= 0.3) {
    engagementScore = 15;
    reasons.push(`Excellent engagement: ${(viewToSubRatio * 100).toFixed(0)}% view-to-sub ratio`);
  } else if (viewToSubRatio >= 0.15) {
    engagementScore = 10;
  } else if (viewToSubRatio >= 0.05) {
    engagementScore = 5;
  }

  // --- Recency (0-10) ---
  if (brand.sponsorship_active) {
    recencyScore = 10;
    reasons.push(`${brand.name} is actively sponsoring creators`);
  }

  const totalScore = nicheScore + affinityScore + sizeScore + engagementScore + recencyScore;

  return {
    brand_id: brand.id,
    brand_name: brand.name,
    brand_website: brand.website,
    brand_industry: brand.industry,
    brand_category: brand.category,
    score: totalScore,
    niche_score: nicheScore,
    affinity_score: affinityScore,
    size_score: sizeScore,
    engagement_score: engagementScore,
    recency_score: recencyScore,
    match_reasons: reasons,
  };
}

/**
 * Score all brands against a creator and return top matches.
 */
export function rankBrandMatches(
  brands: BrandRow[],
  channel: ChannelData,
  analysis: ContentAnalysis,
  limit: number = 50
): BrandMatch[] {
  return brands
    .map((brand) => scoreBrandMatch(brand, channel, analysis))
    .filter((match) => match.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
