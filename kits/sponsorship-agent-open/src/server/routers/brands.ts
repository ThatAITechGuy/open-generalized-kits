import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { rankBrandMatches } from "@/lib/matching";
import { TRPCError } from "@trpc/server";
import type { ContentAnalysis } from "@/lib/anthropic";

export const brandsRouter = router({
  /**
   * Get all brands in the database.
   */
  list: protectedProcedure
    .input(
      z.object({
        search: z.string().optional(),
        industry: z.string().optional(),
        limit: z.number().min(1).max(200).default(100),
        offset: z.number().min(0).default(0),
      }).optional()
    )
    .query(async ({ ctx, input }) => {
      let query = ctx.supabase
        .from("brands")
        .select("*", { count: "exact" })
        .eq("sponsorship_active", true)
        .order("name")
        .range(input?.offset ?? 0, (input?.offset ?? 0) + (input?.limit ?? 100) - 1);

      if (input?.search) {
        query = query.ilike("name", `%${input.search}%`);
      }
      if (input?.industry) {
        query = query.eq("industry", input.industry);
      }

      const { data, count, error } = await query;
      if (error) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: error.message });

      return { brands: data ?? [], total: count ?? 0 };
    }),

  /**
   * Get brand matches for the current user's channel.
   * Requires content analysis to have been run first.
   */
  getMatches: protectedProcedure
    .input(
      z.object({
        analysisJson: z.string(), // Serialized ContentAnalysis from analyzeContent
        limit: z.number().min(1).max(100).default(50),
      })
    )
    .query(async ({ ctx, input }) => {
      // Get user's channel
      const { data: channel } = await ctx.supabase
        .from("channels")
        .select("*")
        .eq("user_id", ctx.user.id)
        .single();

      if (!channel) {
        throw new TRPCError({ code: "NOT_FOUND", message: "No channel connected." });
      }

      // Get all active brands
      const { data: brands } = await ctx.supabase
        .from("brands")
        .select("*")
        .eq("sponsorship_active", true);

      if (!brands || brands.length === 0) {
        return { matches: [], total: 0 };
      }

      // Parse the analysis
      let analysis: ContentAnalysis;
      try {
        analysis = JSON.parse(input.analysisJson);
      } catch {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid analysis data." });
      }

      // Run matching algorithm
      const matches = rankBrandMatches(brands, channel, analysis, input.limit);

      return { matches, total: matches.length };
    }),

  /**
   * Generate matches and save them to the database.
   */
  generateMatches: protectedProcedure
    .input(z.object({ analysisJson: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const { data: channel } = await ctx.supabase
        .from("channels")
        .select("*")
        .eq("user_id", ctx.user.id)
        .single();

      if (!channel) {
        throw new TRPCError({ code: "NOT_FOUND", message: "No channel connected." });
      }

      const { data: brands } = await ctx.supabase
        .from("brands")
        .select("*")
        .eq("sponsorship_active", true);

      if (!brands || brands.length === 0) {
        return { saved: 0 };
      }

      let analysis: ContentAnalysis;
      try {
        analysis = JSON.parse(input.analysisJson);
      } catch {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid analysis data." });
      }

      const matches = rankBrandMatches(brands, channel, analysis, 50);

      // Delete old matches for this channel
      await ctx.supabase
        .from("matches")
        .delete()
        .eq("channel_id", channel.id);

      // Insert new matches
      const rows = matches.map((m) => ({
        channel_id: channel.id,
        brand_id: m.brand_id,
        score: m.score,
        niche_score: m.niche_score,
        affinity_score: m.affinity_score,
        size_score: m.size_score,
        engagement_score: m.engagement_score,
        recency_score: m.recency_score,
        status: "pending",
      }));

      if (rows.length > 0) {
        const { error } = await ctx.supabase.from("matches").insert(rows);
        if (error) {
          throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to save matches." });
        }
      }

      return { saved: rows.length };
    }),

  /**
   * Get saved matches from the database (previously generated).
   */
  getSavedMatches: protectedProcedure.query(async ({ ctx }) => {
    const { data: channel } = await ctx.supabase
      .from("channels")
      .select("id")
      .eq("user_id", ctx.user.id)
      .single();

    if (!channel) return { matches: [] };

    const { data: matches } = await ctx.supabase
      .from("matches")
      .select(`
        *,
        brands:brand_id (name, website, industry, category, logo_url, estimated_budget_tier)
      `)
      .eq("channel_id", channel.id)
      .order("score", { ascending: false });

    return { matches: matches ?? [] };
  }),

  /**
   * Update match status (approve, reject, etc.)
   */
  updateMatchStatus: protectedProcedure
    .input(z.object({
      matchId: z.string().uuid(),
      status: z.enum(["pending", "approved", "rejected", "pitched"]),
    }))
    .mutation(async ({ ctx, input }) => {
      const { error } = await ctx.supabase
        .from("matches")
        .update({ status: input.status })
        .eq("id", input.matchId);

      if (error) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to update match." });
      }

      return { success: true };
    }),
});
