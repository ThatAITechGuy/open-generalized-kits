"use client";

import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  UserIcon,
  YoutubeIcon,
  SlidersHorizontalIcon,
  CreditCardIcon,
  Loader2Icon,
  CheckIcon,
  XIcon,
  UnlinkIcon,
  SparklesIcon,
  ZapIcon,
  CrownIcon,
} from "lucide-react";

// ─── Profile Tab ────────────────────────────────────────────────────────────

function ProfileTab() {
  const utils = trpc.useUtils();
  const { data: profile, isLoading } = trpc.settings.getProfile.useQuery();
  const [fullName, setFullName] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const updateProfile = trpc.settings.updateProfile.useMutation({
    onSuccess: () => {
      toast.success("Profile updated successfully.");
      utils.settings.getProfile.invalidate();
    },
    onError: (err) => {
      toast.error(err.message || "Failed to update profile.");
    },
  });

  // Use local state if edited, otherwise show server data
  const displayName = fullName ?? profile?.full_name ?? "";
  const displayAvatar = avatarUrl ?? profile?.avatar_url ?? "";

  const initials = displayName
    ? displayName
        .split(" ")
        .map((n: string) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "?";

  const handleSave = () => {
    updateProfile.mutate({
      full_name: displayName || undefined,
      avatar_url: displayAvatar || undefined,
    });
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Profile Information</CardTitle>
          <CardDescription>
            Update your name and avatar. Your email cannot be changed.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center gap-4">
            <Avatar size="lg">
              {displayAvatar ? (
                <AvatarImage src={displayAvatar} />
              ) : null}
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <div className="space-y-1">
              <p className="text-sm font-medium">{displayName || "No name set"}</p>
              <p className="text-xs text-muted-foreground">{profile?.email}</p>
            </div>
          </div>

          <Separator />

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <label htmlFor="full_name" className="text-sm font-medium">
                Full Name
              </label>
              <Input
                id="full_name"
                placeholder="Your name"
                value={displayName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <label htmlFor="email" className="text-sm font-medium">
                Email
              </label>
              <Input
                id="email"
                value={profile?.email ?? ""}
                disabled
                className="cursor-not-allowed"
              />
              <p className="text-xs text-muted-foreground">
                Email is managed through your login provider.
              </p>
            </div>
          </div>

          <div className="grid gap-2">
            <label htmlFor="avatar_url" className="text-sm font-medium">
              Avatar URL
            </label>
            <Input
              id="avatar_url"
              placeholder="https://example.com/avatar.jpg"
              value={displayAvatar}
              onChange={(e) => setAvatarUrl(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Paste a URL to an image to use as your avatar.
            </p>
          </div>
        </CardContent>
        <CardFooter>
          <Button onClick={handleSave} disabled={updateProfile.isPending}>
            {updateProfile.isPending ? (
              <>
                <Loader2Icon className="size-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Changes"
            )}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

// ─── Channel Tab ────────────────────────────────────────────────────────────

function ChannelTab() {
  const utils = trpc.useUtils();
  const { data: channel, isLoading } = trpc.settings.getChannel.useQuery();
  const [disconnectOpen, setDisconnectOpen] = useState(false);

  const disconnectChannel = trpc.settings.disconnectChannel.useMutation({
    onSuccess: () => {
      toast.success("Channel disconnected successfully.");
      setDisconnectOpen(false);
      utils.settings.getChannel.invalidate();
    },
    onError: (err) => {
      toast.error(err.message || "Failed to disconnect channel.");
    },
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (!channel) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>YouTube Channel</CardTitle>
          <CardDescription>
            No YouTube channel connected to your account.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center gap-4 py-8 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted">
              <YoutubeIcon className="size-6 text-muted-foreground" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium">No channel connected</p>
              <p className="text-xs text-muted-foreground">
                Connect your YouTube channel from the dashboard to get started
                with brand matching and sponsorship tools.
              </p>
            </div>
            <Button variant="outline" onClick={() => {
              window.location.href = "/dashboard";
            }}>
              Go to Dashboard
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Connected Channel</CardTitle>
          <CardDescription>
            Your YouTube channel linked to SponsorAgent.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-4">
            {channel.thumbnail_url ? (
              <img
                src={channel.thumbnail_url}
                alt={channel.title}
                className="size-16 rounded-full ring-1 ring-border"
              />
            ) : (
              <div className="flex size-16 items-center justify-center rounded-full bg-muted">
                <YoutubeIcon className="size-8 text-muted-foreground" />
              </div>
            )}
            <div className="space-y-1">
              <p className="text-base font-semibold">{channel.title}</p>
              {channel.custom_url && (
                <p className="text-sm text-muted-foreground">{channel.custom_url}</p>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <Badge variant="secondary">
                  {formatNumber(channel.subscriber_count)} subscribers
                </Badge>
                <Badge variant="secondary">
                  {formatNumber(channel.video_count)} videos
                </Badge>
                <Badge variant="secondary">
                  {formatNumber(channel.view_count)} views
                </Badge>
              </div>
            </div>
          </div>

          <Separator />

          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <p className="text-muted-foreground">Connected</p>
              <p className="font-medium">{formatDate(channel.connected_at)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Last Synced</p>
              <p className="font-medium">
                {channel.last_synced_at
                  ? formatDate(channel.last_synced_at)
                  : "Never"}
              </p>
            </div>
          </div>
        </CardContent>
        <CardFooter>
          <Dialog open={disconnectOpen} onOpenChange={setDisconnectOpen}>
            <DialogTrigger
              render={
                <Button variant="destructive">
                  <UnlinkIcon className="size-4" />
                  Disconnect Channel
                </Button>
              }
            />
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Disconnect Channel</DialogTitle>
                <DialogDescription>
                  This will remove your YouTube channel and all associated data
                  (videos, matches) from SponsorAgent. This action cannot be
                  undone.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => setDisconnectOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => disconnectChannel.mutate()}
                  disabled={disconnectChannel.isPending}
                >
                  {disconnectChannel.isPending ? (
                    <>
                      <Loader2Icon className="size-4 animate-spin" />
                      Disconnecting...
                    </>
                  ) : (
                    "Disconnect"
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardFooter>
      </Card>
    </div>
  );
}

// ─── Preferences Tab ────────────────────────────────────────────────────────

function PreferencesTab() {
  const utils = trpc.useUtils();
  const { data: preferences, isLoading } = trpc.settings.getPreferences.useQuery();

  const [minRate, setMinRate] = useState<number | null>(null);
  const [excludedCategories, setExcludedCategories] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<Record<string, boolean> | null>(null);

  const updatePreferences = trpc.settings.updatePreferences.useMutation({
    onSuccess: () => {
      toast.success("Preferences saved successfully.");
      utils.settings.getPreferences.invalidate();
    },
    onError: (err) => {
      toast.error(err.message || "Failed to save preferences.");
    },
  });

  const displayRate = minRate ?? preferences?.min_rate ?? 0;
  const displayCategories =
    excludedCategories ??
    (preferences?.excluded_categories?.join(", ") ?? "");
  const displayNotifications: Record<string, boolean> = notifications ?? preferences?.notifications ?? {
    email_matches: true,
    email_pitches: true,
    email_deals: true,
    email_weekly_digest: false,
  };

  const handleSave = () => {
    const parsedCategories = displayCategories
      .split(",")
      .map((c: string) => c.trim())
      .filter(Boolean);

    updatePreferences.mutate({
      min_rate: displayRate,
      excluded_categories: parsedCategories,
      notifications: {
        email_matches: displayNotifications.email_matches ?? true,
        email_pitches: displayNotifications.email_pitches ?? true,
        email_deals: displayNotifications.email_deals ?? true,
        email_weekly_digest: displayNotifications.email_weekly_digest ?? false,
      },
    });
  };

  const toggleNotification = (key: string) => {
    const current: Record<string, boolean> = { ...displayNotifications };
    setNotifications({
      ...current,
      [key]: !current[key],
    });
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  const notificationOptions = [
    {
      key: "email_matches",
      label: "New brand matches",
      description: "Get notified when new brand matches are found for your channel.",
    },
    {
      key: "email_pitches",
      label: "Pitch updates",
      description: "Get notified when pitches are opened or replied to.",
    },
    {
      key: "email_deals",
      label: "Deal activity",
      description: "Get notified about deal negotiations and status changes.",
    },
    {
      key: "email_weekly_digest",
      label: "Weekly digest",
      description: "Receive a weekly summary of your sponsorship activity.",
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Rate Preferences</CardTitle>
          <CardDescription>
            Set your minimum acceptable rate for sponsorship deals.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <label htmlFor="min_rate" className="text-sm font-medium">
              Minimum Rate (USD)
            </label>
            <div className="relative">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                $
              </span>
              <Input
                id="min_rate"
                type="number"
                min={0}
                step={50}
                placeholder="0"
                value={displayRate || ""}
                onChange={(e) => setMinRate(Number(e.target.value) || 0)}
                className="pl-6"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Brands offering below this rate will be filtered from your matches.
              Set to 0 to see all matches.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Excluded Categories</CardTitle>
          <CardDescription>
            Brand categories you do not want to work with.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <label htmlFor="excluded_categories" className="text-sm font-medium">
              Excluded Categories
            </label>
            <Input
              id="excluded_categories"
              placeholder="e.g. Gambling, Tobacco, Crypto"
              value={displayCategories}
              onChange={(e) => setExcludedCategories(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Comma-separated list of brand categories. Matching brands in these
              categories will be excluded from your results.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Email Notifications</CardTitle>
          <CardDescription>
            Choose which email notifications you want to receive.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {notificationOptions.map((option) => (
            <label
              key={option.key}
              className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50"
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={displayNotifications[option.key] ?? false}
                onClick={() => toggleNotification(option.key)}
                className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border transition-colors ${
                  displayNotifications[option.key]
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input bg-background"
                }`}
              >
                {displayNotifications[option.key] && (
                  <CheckIcon className="size-3" />
                )}
              </button>
              <div className="space-y-0.5">
                <p className="text-sm font-medium leading-none">
                  {option.label}
                </p>
                <p className="text-xs text-muted-foreground">
                  {option.description}
                </p>
              </div>
            </label>
          ))}
        </CardContent>
        <CardFooter>
          <Button onClick={handleSave} disabled={updatePreferences.isPending}>
            {updatePreferences.isPending ? (
              <>
                <Loader2Icon className="size-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Preferences"
            )}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

// ─── Subscription Tab ───────────────────────────────────────────────────────

function SubscriptionTab() {
  const plans = [
    {
      name: "Free",
      price: "$0",
      period: "forever",
      current: true,
      icon: ZapIcon,
      features: [
        "Channel audit & basic insights",
        "Up to 5 brand matches",
        "Basic content analysis",
        "Community support",
      ],
    },
    {
      name: "Pro",
      price: "$19",
      period: "/month",
      current: false,
      icon: SparklesIcon,
      popular: true,
      features: [
        "Everything in Free, plus:",
        "Unlimited brand matches",
        "AI-powered pitch generation",
        "Email outreach tools",
        "Rate recommendations",
        "Deal tracking pipeline",
        "Priority support",
      ],
    },
    {
      name: "Premium",
      price: "$39",
      period: "/month",
      current: false,
      icon: CrownIcon,
      features: [
        "Everything in Pro, plus:",
        "Advanced content analytics",
        "Automated follow-ups",
        "Brand contact database",
        "Custom email templates",
        "Weekly sponsorship digest",
        "Dedicated account manager",
        "API access",
      ],
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Current Plan</CardTitle>
          <CardDescription>
            You are currently on the <strong>Free</strong> plan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3">
            <Badge variant="secondary">Free Plan</Badge>
            <span className="text-sm text-muted-foreground">
              Upgrade to unlock AI pitches, outreach tools, and more.
            </span>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-3">
        {plans.map((plan) => (
          <Card
            key={plan.name}
            className={
              plan.popular
                ? "ring-2 ring-primary"
                : ""
            }
          >
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <plan.icon className="size-5 text-primary" />
                  <CardTitle>{plan.name}</CardTitle>
                </div>
                {plan.popular && <Badge>Popular</Badge>}
                {plan.current && <Badge variant="outline">Current</Badge>}
              </div>
              <CardDescription>
                <span className="text-2xl font-bold text-foreground">
                  {plan.price}
                </span>
                <span className="text-muted-foreground">{plan.period}</span>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm">
                    <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
            <CardFooter>
              {plan.current ? (
                <Button variant="outline" className="w-full" disabled>
                  Current Plan
                </Button>
              ) : (
                <Button
                  className="w-full"
                  variant={plan.popular ? "default" : "outline"}
                  onClick={() =>
                    toast.info("Stripe integration coming soon. Stay tuned!")
                  }
                >
                  Upgrade to {plan.name}
                </Button>
              )}
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toString();
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ─── Main Page ──────────────────────────────────────────────────────────────

export default function SettingsPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">
          Manage your account, channel, and preferences.
        </p>
      </div>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">
            <UserIcon className="size-4" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="channel">
            <YoutubeIcon className="size-4" />
            Channel
          </TabsTrigger>
          <TabsTrigger value="preferences">
            <SlidersHorizontalIcon className="size-4" />
            Preferences
          </TabsTrigger>
          <TabsTrigger value="subscription">
            <CreditCardIcon className="size-4" />
            Subscription
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="pt-6">
          <ProfileTab />
        </TabsContent>
        <TabsContent value="channel" className="pt-6">
          <ChannelTab />
        </TabsContent>
        <TabsContent value="preferences" className="pt-6">
          <PreferencesTab />
        </TabsContent>
        <TabsContent value="subscription" className="pt-6">
          <SubscriptionTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
