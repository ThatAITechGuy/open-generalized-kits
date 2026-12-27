/**
 * SponsorAgent — Brand Database Seed Script
 *
 * Seeds the brand database with initial brands known to sponsor YouTube creators.
 * Run with: npx tsx scripts/seed-brands.ts
 *
 * Requires SUPABASE_SERVICE_ROLE_KEY in .env.local
 */

import { createClient } from "@supabase/supabase-js";
import * as dotenv from "dotenv";
import * as path from "path";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local"
  );
  process.exit(1);
}

// Use service role key to bypass RLS
const supabase = createClient(supabaseUrl, supabaseServiceKey);

// Curated seed brands — companies known to actively sponsor YouTube creators
// Organized by category with estimated budget tier
const SEED_BRANDS = [
  // Tech & Software
  { name: "NordVPN", website: "https://nordvpn.com", industry: "Technology", category: "VPN/Security", estimated_budget_tier: "enterprise" as const },
  { name: "ExpressVPN", website: "https://expressvpn.com", industry: "Technology", category: "VPN/Security", estimated_budget_tier: "enterprise" as const },
  { name: "Surfshark", website: "https://surfshark.com", industry: "Technology", category: "VPN/Security", estimated_budget_tier: "large" as const },
  { name: "Squarespace", website: "https://squarespace.com", industry: "Technology", category: "Website Builder", estimated_budget_tier: "enterprise" as const },
  { name: "Wix", website: "https://wix.com", industry: "Technology", category: "Website Builder", estimated_budget_tier: "enterprise" as const },
  { name: "Shopify", website: "https://shopify.com", industry: "Technology", category: "E-commerce", estimated_budget_tier: "enterprise" as const },
  { name: "Notion", website: "https://notion.so", industry: "Technology", category: "Productivity", estimated_budget_tier: "large" as const },
  { name: "Monday.com", website: "https://monday.com", industry: "Technology", category: "Productivity", estimated_budget_tier: "enterprise" as const },
  { name: "Grammarly", website: "https://grammarly.com", industry: "Technology", category: "Writing Tool", estimated_budget_tier: "enterprise" as const },
  { name: "Brilliant", website: "https://brilliant.org", industry: "Education", category: "Learning Platform", estimated_budget_tier: "large" as const },
  { name: "Skillshare", website: "https://skillshare.com", industry: "Education", category: "Learning Platform", estimated_budget_tier: "large" as const },
  { name: "Curiosity Stream", website: "https://curiositystream.com", industry: "Education", category: "Streaming", estimated_budget_tier: "medium" as const },
  { name: "Nebula", website: "https://nebula.tv", industry: "Education", category: "Streaming", estimated_budget_tier: "medium" as const },
  { name: "Aura", website: "https://aura.com", industry: "Technology", category: "Identity Protection", estimated_budget_tier: "large" as const },
  { name: "DeleteMe", website: "https://joindeleteme.com", industry: "Technology", category: "Privacy", estimated_budget_tier: "medium" as const },
  { name: "1Password", website: "https://1password.com", industry: "Technology", category: "Security", estimated_budget_tier: "large" as const },
  { name: "Dashlane", website: "https://dashlane.com", industry: "Technology", category: "Security", estimated_budget_tier: "large" as const },

  // Finance & Business
  { name: "Fundrise", website: "https://fundrise.com", industry: "Finance", category: "Investing", estimated_budget_tier: "large" as const },
  { name: "Public.com", website: "https://public.com", industry: "Finance", category: "Investing", estimated_budget_tier: "large" as const },
  { name: "Wealthfront", website: "https://wealthfront.com", industry: "Finance", category: "Investing", estimated_budget_tier: "large" as const },
  { name: "Betterment", website: "https://betterment.com", industry: "Finance", category: "Investing", estimated_budget_tier: "large" as const },
  { name: "Webull", website: "https://webull.com", industry: "Finance", category: "Trading", estimated_budget_tier: "large" as const },
  { name: "Mint Mobile", website: "https://mintmobile.com", industry: "Telecom", category: "Mobile", estimated_budget_tier: "enterprise" as const },
  { name: "Incogni", website: "https://incogni.com", industry: "Technology", category: "Privacy", estimated_budget_tier: "large" as const },
  { name: "ZipRecruiter", website: "https://ziprecruiter.com", industry: "Business", category: "Recruiting", estimated_budget_tier: "enterprise" as const },
  { name: "LinkedIn", website: "https://linkedin.com", industry: "Business", category: "Professional Network", estimated_budget_tier: "enterprise" as const },
  { name: "Hubspot", website: "https://hubspot.com", industry: "Business", category: "CRM/Marketing", estimated_budget_tier: "enterprise" as const },
  { name: "Canva", website: "https://canva.com", industry: "Technology", category: "Design", estimated_budget_tier: "enterprise" as const },

  // Gaming & Entertainment
  { name: "Razer", website: "https://razer.com", industry: "Gaming", category: "Peripherals", estimated_budget_tier: "enterprise" as const },
  { name: "Corsair", website: "https://corsair.com", industry: "Gaming", category: "Peripherals", estimated_budget_tier: "enterprise" as const },
  { name: "SteelSeries", website: "https://steelseries.com", industry: "Gaming", category: "Peripherals", estimated_budget_tier: "large" as const },
  { name: "HyperX", website: "https://hyperx.com", industry: "Gaming", category: "Peripherals", estimated_budget_tier: "large" as const },
  { name: "Logitech G", website: "https://logitechg.com", industry: "Gaming", category: "Peripherals", estimated_budget_tier: "enterprise" as const },
  { name: "Secretlab", website: "https://secretlab.co", industry: "Gaming", category: "Furniture", estimated_budget_tier: "large" as const },
  { name: "dbrand", website: "https://dbrand.com", industry: "Consumer", category: "Accessories", estimated_budget_tier: "large" as const },
  { name: "Ridge Wallet", website: "https://ridge.com", industry: "Consumer", category: "Accessories", estimated_budget_tier: "large" as const },
  { name: "Displate", website: "https://displate.com", industry: "Consumer", category: "Home Decor", estimated_budget_tier: "large" as const },
  { name: "Audible", website: "https://audible.com", industry: "Entertainment", category: "Audiobooks", estimated_budget_tier: "enterprise" as const },
  { name: "Raid: Shadow Legends", website: "https://plarium.com", industry: "Gaming", category: "Mobile Games", estimated_budget_tier: "enterprise" as const },
  { name: "Genshin Impact", website: "https://genshin.hoyoverse.com", industry: "Gaming", category: "Games", estimated_budget_tier: "enterprise" as const },

  // Health & Wellness
  { name: "Athletic Greens (AG1)", website: "https://athleticgreens.com", industry: "Health", category: "Supplements", estimated_budget_tier: "enterprise" as const },
  { name: "BetterHelp", website: "https://betterhelp.com", industry: "Health", category: "Mental Health", estimated_budget_tier: "enterprise" as const },
  { name: "HelloFresh", website: "https://hellofresh.com", industry: "Food", category: "Meal Kits", estimated_budget_tier: "enterprise" as const },
  { name: "Factor", website: "https://factor75.com", industry: "Food", category: "Meal Delivery", estimated_budget_tier: "large" as const },
  { name: "Huel", website: "https://huel.com", industry: "Food", category: "Nutrition", estimated_budget_tier: "large" as const },
  { name: "Magic Spoon", website: "https://magicspoon.com", industry: "Food", category: "Cereal", estimated_budget_tier: "medium" as const },
  { name: "Manscaped", website: "https://manscaped.com", industry: "Personal Care", category: "Grooming", estimated_budget_tier: "enterprise" as const },
  { name: "Dr. Squatch", website: "https://drsquatch.com", industry: "Personal Care", category: "Soap/Grooming", estimated_budget_tier: "large" as const },
  { name: "Keeps", website: "https://keeps.com", industry: "Health", category: "Hair Loss", estimated_budget_tier: "large" as const },
  { name: "Eight Sleep", website: "https://eightsleep.com", industry: "Health", category: "Sleep Tech", estimated_budget_tier: "large" as const },
  { name: "Helix Sleep", website: "https://helixsleep.com", industry: "Consumer", category: "Mattress", estimated_budget_tier: "large" as const },

  // Fashion & Lifestyle
  { name: "MVMT", website: "https://mvmt.com", industry: "Fashion", category: "Watches", estimated_budget_tier: "large" as const },
  { name: "Raycon", website: "https://rayconglobal.com", industry: "Consumer", category: "Audio", estimated_budget_tier: "large" as const },
  { name: "Casetify", website: "https://casetify.com", industry: "Consumer", category: "Phone Cases", estimated_budget_tier: "large" as const },
  { name: "Anker", website: "https://anker.com", industry: "Technology", category: "Electronics", estimated_budget_tier: "enterprise" as const },
  { name: "Ekster", website: "https://ekster.com", industry: "Consumer", category: "Wallets", estimated_budget_tier: "medium" as const },

  // DTC / E-commerce brands that sponsor heavily
  { name: "Dollar Shave Club", website: "https://dollarshaveclub.com", industry: "Personal Care", category: "Grooming", estimated_budget_tier: "enterprise" as const },
  { name: "Honey (PayPal)", website: "https://joinhoney.com", industry: "Technology", category: "Browser Extension", estimated_budget_tier: "enterprise" as const },
  { name: "Rakuten", website: "https://rakuten.com", industry: "Finance", category: "Cashback", estimated_budget_tier: "enterprise" as const },
  { name: "SeatGeek", website: "https://seatgeek.com", industry: "Entertainment", category: "Tickets", estimated_budget_tier: "enterprise" as const },
  { name: "Established Titles", website: "https://establishedtitles.com", industry: "Consumer", category: "Novelty", estimated_budget_tier: "medium" as const },
  { name: "Function of Beauty", website: "https://functionofbeauty.com", industry: "Personal Care", category: "Hair Care", estimated_budget_tier: "large" as const },
  { name: "Native", website: "https://nativecos.com", industry: "Personal Care", category: "Deodorant", estimated_budget_tier: "large" as const },
];

async function seed() {
  console.log(`Seeding ${SEED_BRANDS.length} brands...`);

  // Insert in batches of 50
  const batchSize = 50;
  let inserted = 0;
  let skipped = 0;

  for (let i = 0; i < SEED_BRANDS.length; i += batchSize) {
    const batch = SEED_BRANDS.slice(i, i + batchSize).map((b) => ({
      ...b,
      sponsorship_active: true,
    }));

    const { data, error } = await supabase
      .from("brands")
      .upsert(batch, { onConflict: "name", ignoreDuplicates: true })
      .select();

    if (error) {
      console.error(`Error inserting batch: ${error.message}`);
      skipped += batch.length;
    } else {
      inserted += data?.length ?? 0;
    }
  }

  console.log(`Done: ${inserted} inserted, ${skipped} skipped/errored`);
  console.log(
    `Total brands in database: check Supabase dashboard > Table Editor > brands`
  );
}

seed().catch(console.error);
