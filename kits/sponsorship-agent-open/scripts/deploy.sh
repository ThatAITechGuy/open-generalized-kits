#!/bin/bash
# SponsorAgent — One-click deploy to Vercel
# Usage: bash scripts/deploy.sh
#
# Prerequisites:
#   - Vercel CLI installed: npm i -g vercel
#   - Vercel account linked: vercel login
#   - Supabase project created with migration applied
#   - All env vars configured in Vercel dashboard or via this script

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${GREEN}=== SponsorAgent Deploy ===${NC}"
echo ""

# 1. Check Vercel CLI
if ! command -v vercel &> /dev/null; then
  echo -e "${YELLOW}Installing Vercel CLI...${NC}"
  npm i -g vercel
fi

echo -e "  Vercel CLI: $(vercel --version) ✓"

# 2. Check if project is linked
if [ ! -d .vercel ]; then
  echo ""
  echo -e "${YELLOW}Linking project to Vercel...${NC}"
  vercel link
fi

# 3. Set environment variables
echo ""
echo -e "${YELLOW}Configuring environment variables...${NC}"

if [ -f .env.local ]; then
  echo "Found .env.local — pushing env vars to Vercel..."

  # Read each non-comment, non-empty line from .env.local
  while IFS= read -r line; do
    # Skip comments and empty lines
    [[ "$line" =~ ^#.*$ ]] && continue
    [[ -z "$line" ]] && continue

    # Extract key and value
    KEY=$(echo "$line" | cut -d'=' -f1)
    VALUE=$(echo "$line" | cut -d'=' -f2-)

    # Skip placeholder values
    [[ "$VALUE" == "your-"* ]] && continue
    [[ -z "$VALUE" ]] && continue

    # Set in Vercel (production + preview)
    echo "$VALUE" | vercel env add "$KEY" production --force 2>/dev/null || true
    echo -e "  Set $KEY ✓"
  done < .env.local
else
  echo -e "${RED}No .env.local found. Create it first with: bash scripts/setup.sh${NC}"
  echo "Or set env vars manually in the Vercel dashboard."
fi

# 4. Deploy
echo ""
echo -e "${YELLOW}Deploying to Vercel...${NC}"
echo ""

vercel --prod

echo ""
echo -e "${GREEN}=== Deploy Complete ===${NC}"
echo ""
echo "Post-deploy checklist:"
echo "  1. Update NEXT_PUBLIC_APP_URL in Vercel env vars to your production URL"
echo "  2. Add production URL to Google OAuth authorized redirect URIs"
echo "  3. Update Supabase Auth redirect URL to include production domain"
echo "  4. Test login flow on production"
echo ""
