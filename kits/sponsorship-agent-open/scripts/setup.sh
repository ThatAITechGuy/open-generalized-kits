#!/bin/bash
# SponsorAgent — One-click local setup
# Usage: bash scripts/setup.sh

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${GREEN}=== SponsorAgent Local Setup ===${NC}"
echo ""

# 1. Check prerequisites
echo -e "${YELLOW}Checking prerequisites...${NC}"

if ! command -v node &> /dev/null; then
  echo -e "${RED}Node.js is required but not installed. Install from https://nodejs.org${NC}"
  exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
  echo -e "${RED}Node.js 18+ required. Current: $(node -v)${NC}"
  exit 1
fi

echo -e "  Node.js: $(node -v) ✓"
echo -e "  npm: $(npm -v) ✓"

# 2. Install dependencies
echo ""
echo -e "${YELLOW}Installing dependencies...${NC}"
npm install --silent

# 3. Create .env.local if it doesn't exist
if [ ! -f .env.local ]; then
  echo ""
  echo -e "${YELLOW}Creating .env.local from template...${NC}"
  cp .env.local.example .env.local
  echo -e "${GREEN}Created .env.local${NC}"
  echo ""
  echo -e "${RED}IMPORTANT: You need to fill in your API keys in .env.local:${NC}"
  echo ""
  echo "  Required for basic functionality:"
  echo "    NEXT_PUBLIC_SUPABASE_URL     — From Supabase Dashboard > Settings > API"
  echo "    NEXT_PUBLIC_SUPABASE_ANON_KEY — From Supabase Dashboard > Settings > API"
  echo "    SUPABASE_SERVICE_ROLE_KEY    — From Supabase Dashboard > Settings > API"
  echo ""
  echo "  Required for YouTube integration:"
  echo "    YOUTUBE_API_KEY              — From Google Cloud Console > APIs > YouTube Data API v3"
  echo ""
  echo "  Required for AI content analysis:"
  echo "    ANTHROPIC_API_KEY            — From console.anthropic.com"
  echo ""
  echo -e "${YELLOW}Setup Supabase:${NC}"
  echo "  1. Create project at https://supabase.com/dashboard"
  echo "  2. Go to Settings > API and copy URL + anon key + service role key"
  echo "  3. Go to Authentication > Providers > Google and enable it"
  echo "     - Google Client ID + Secret from Google Cloud Console"
  echo "     - Set redirect URL to: http://localhost:3000/callback"
  echo "  4. Go to SQL Editor and run: supabase/migrations/001_initial_schema.sql"
  echo ""
  echo -e "${YELLOW}Setup YouTube API:${NC}"
  echo "  1. Go to https://console.cloud.google.com"
  echo "  2. Create project > Enable YouTube Data API v3"
  echo "  3. Create API Key (restrict to YouTube Data API)"
  echo ""
  echo -e "${YELLOW}Setup Google OAuth (for login):${NC}"
  echo "  1. Google Cloud Console > APIs & Services > Credentials"
  echo "  2. Create OAuth 2.0 Client ID (Web application)"
  echo "  3. Authorized redirect URI: https://<your-supabase-project>.supabase.co/auth/v1/callback"
  echo "  4. Copy Client ID + Secret to Supabase Auth > Google provider"
  echo ""
else
  echo -e "  .env.local already exists ✓"
fi

# 4. Verify env vars are set
echo ""
echo -e "${YELLOW}Checking environment variables...${NC}"

check_env() {
  if grep -q "^$1=your-" .env.local 2>/dev/null || grep -q "^$1=$" .env.local 2>/dev/null; then
    echo -e "  ${RED}✗ $1 — not configured${NC}"
    return 1
  elif grep -q "^$1=" .env.local 2>/dev/null; then
    echo -e "  ${GREEN}✓ $1${NC}"
    return 0
  else
    echo -e "  ${RED}✗ $1 — missing${NC}"
    return 1
  fi
}

MISSING=0
check_env "NEXT_PUBLIC_SUPABASE_URL" || MISSING=1
check_env "NEXT_PUBLIC_SUPABASE_ANON_KEY" || MISSING=1
check_env "YOUTUBE_API_KEY" || MISSING=1
check_env "ANTHROPIC_API_KEY" || MISSING=1

if [ "$MISSING" -eq 1 ]; then
  echo ""
  echo -e "${YELLOW}Some environment variables are not configured yet.${NC}"
  echo "Edit .env.local and fill in the missing values, then run: npm run dev"
else
  echo ""
  echo -e "${GREEN}All required environment variables are set!${NC}"
fi

# 5. Build check
echo ""
echo -e "${YELLOW}Running build check...${NC}"
if npm run build --silent 2>/dev/null; then
  echo -e "${GREEN}Build successful ✓${NC}"
else
  echo -e "${YELLOW}Build has warnings (expected before env vars are configured)${NC}"
fi

# 6. Done
echo ""
echo -e "${GREEN}=== Setup Complete ===${NC}"
echo ""
echo "Next steps:"
echo "  1. Fill in .env.local with your API keys (if not done)"
echo "  2. Run the database migration in Supabase SQL Editor"
echo "  3. Start the dev server: npm run dev"
echo "  4. Open http://localhost:3000"
echo ""
