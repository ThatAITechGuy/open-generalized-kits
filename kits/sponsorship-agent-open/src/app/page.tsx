import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Zap, Target, Send, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col">
      {/* Header */}
      <header className="border-b">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600">
              <Zap className="h-4 w-4 text-white" />
            </div>
            <span className="text-lg font-semibold tracking-tight">
              SponsorAgent
            </span>
          </div>
          <nav className="flex items-center gap-4">
            <Link
              href="/login"
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              Log in
            </Link>
            <Link
              href="/login"
              className={cn(buttonVariants({ size: "sm" }))}
            >
              Get Started
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-6 py-24 text-center">
          <div className="mx-auto max-w-3xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border bg-muted/50 px-4 py-1.5 text-sm text-muted-foreground">
              <Zap className="h-3.5 w-3.5 text-indigo-500" />
              AI-powered sponsorship management
            </div>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl">
              Turn Your YouTube Channel Into a{" "}
              <span className="text-indigo-600">Revenue Machine</span>
            </h1>
            <p className="mt-6 text-lg text-muted-foreground sm:text-xl">
              SponsorAgent uses AI to find brands that match your content, craft
              compelling pitches, and manage your sponsorship pipeline -- so you
              can focus on creating.
            </p>
            <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
              <Link
                href="/login"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "h-12 px-8 text-base"
                )}
              >
                Connect Your YouTube Channel
              </Link>
              <p className="text-sm text-muted-foreground">
                Free channel audit. No credit card required.
              </p>
            </div>
          </div>
        </section>

        {/* Value Props */}
        <section className="border-t bg-muted/30">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <div className="mb-12 text-center">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Everything you need to land brand deals
              </h2>
              <p className="mt-3 text-muted-foreground">
                From discovery to close, SponsorAgent handles the heavy lifting.
              </p>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              <Card>
                <CardHeader>
                  <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-100 dark:bg-indigo-900/30">
                    <Target className="h-5 w-5 text-indigo-600" />
                  </div>
                  <CardTitle className="text-lg">
                    Smart Brand Matching
                  </CardTitle>
                  <CardDescription>
                    AI analyzes your content, audience, and niche to find brands
                    that are the perfect fit -- not just any brand with a budget.
                  </CardDescription>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 dark:bg-emerald-900/30">
                    <Send className="h-5 w-5 text-emerald-600" />
                  </div>
                  <CardTitle className="text-lg">AI Pitch Writer</CardTitle>
                  <CardDescription>
                    Generate personalized outreach emails that reference specific
                    brand campaigns and explain why you are the right creator.
                  </CardDescription>
                </CardHeader>
              </Card>
              <Card>
                <CardHeader>
                  <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-900/30">
                    <TrendingUp className="h-5 w-5 text-amber-600" />
                  </div>
                  <CardTitle className="text-lg">Deal Pipeline</CardTitle>
                  <CardDescription>
                    Track every deal from first contact to signed contract.
                    Never lose track of a follow-up or forget a negotiation
                    detail.
                  </CardDescription>
                </CardHeader>
              </Card>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="border-t">
          <div className="mx-auto max-w-6xl px-6 py-20 text-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Ready to see what you are missing?
            </h2>
            <p className="mt-3 text-muted-foreground">
              Get a free channel audit and see which brands are already
              sponsoring creators like you.
            </p>
            <Link
              href="/login"
              className={cn(
                buttonVariants({ size: "lg" }),
                "mt-8 h-12 px-8 text-base"
              )}
            >
              Get Your Free Channel Audit
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <p className="text-sm text-muted-foreground">
            &copy; {new Date().getFullYear()} SponsorAgent. All rights reserved.
          </p>
          <p className="text-sm text-muted-foreground">
            A SaaS tool for creators. Not a talent agency.
          </p>
        </div>
      </footer>
    </div>
  );
}
