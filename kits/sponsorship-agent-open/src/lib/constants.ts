export const APP_NAME = "SponsorAgent";
export const APP_DESCRIPTION =
  "AI-powered sponsorship manager that helps creators find, pitch, and close brand deals.";
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const PRICING_TIERS = {
  free: {
    name: "Free",
    price: 0,
    description: "Channel audit and basic insights",
    features: [
      "Channel audit report",
      "Basic sponsorship readiness score",
      "Up to 3 brand suggestions",
    ],
  },
  pro: {
    name: "Pro",
    price: 19,
    description: "Full outreach and pitch generation",
    features: [
      "Everything in Free",
      "AI-generated pitch emails",
      "Up to 50 brand matches/month",
      "Email outreach tools",
      "Basic analytics",
    ],
  },
  premium: {
    name: "Premium",
    price: 39,
    description: "Advanced deal management and optimization",
    features: [
      "Everything in Pro",
      "Unlimited brand matches",
      "Deal pipeline management",
      "Rate negotiation assistant",
      "Priority support",
      "Advanced analytics",
    ],
  },
} as const;

export const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: "LayoutDashboard" },
  { label: "Brands", href: "/brands", icon: "Building2" },
  { label: "Pitches", href: "/pitches", icon: "Send" },
  { label: "Deals", href: "/deals", icon: "Handshake" },
  { label: "Settings", href: "/settings", icon: "Settings" },
] as const;
