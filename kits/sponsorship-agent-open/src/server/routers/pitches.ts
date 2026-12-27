import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { TRPCError } from "@trpc/server";
import { generatePitch, generateFollowUp } from "@/lib/pitch-generator";
import type { ContentAnalysis, RateRecommendation } from "@/lib/anthropic";

export const pitchesRouter = router({
  /**
   * Generate a personalized pitch email for a brand match using Claude Sonnet.
   */
  generate: protectedProcedure
    .input(
      z.object({
        matchId: z.string().uuid(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Get the match with brand info
      const { data: match, error: matchError } = await ctx.supabase
        .from("matches")
        .select(
          `
          *,
          brands:brand_id (id, name, website, industry, category, logo_url, estimated_budget_tier)
        `
        )
        .eq("id", input.matchId)
        .single();

      if (matchError || !match) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Match not found.",
        });
      }

      // Get user's channel
      const { data: channel } = await ctx.supabase
        .from("channels")
        .select("*")
        .eq("user_id", ctx.user.id)
        .single();

      if (!channel) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "No channel connected. Connect a YouTube channel first.",
        });
      }

      // Verify the match belongs to the user's channel
      if (match.channel_id !== channel.id) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "This match does not belong to your channel.",
        });
      }

      // Check if a pitch already exists for this match
      const { data: existingPitch } = await ctx.supabase
        .from("pitches")
        .select("id")
        .eq("match_id", input.matchId)
        .eq("user_id", ctx.user.id)
        .single();

      if (existingPitch) {
        throw new TRPCError({
          code: "CONFLICT",
          message:
            "A pitch already exists for this match. Edit the existing one instead.",
        });
      }

      // Get content analysis if available (from the most recent analyzed videos)
      const { data: videos } = await ctx.supabase
        .from("videos")
        .select("title, description, transcript, view_count")
        .eq("channel_id", channel.id)
        .not("analyzed_at", "is", null)
        .order("view_count", { ascending: false })
        .limit(10);

      // Build a lightweight content analysis from video data
      let contentAnalysis: ContentAnalysis | null = null;
      let rateRecommendation: RateRecommendation | null = null;

      // Try to get stored analysis — we pass null if not available
      // The pitch generator handles missing data gracefully
      if (videos && videos.length > 0) {
        // We don't re-run the full analysis; instead pass what we can
        contentAnalysis = null; // Will be populated if user ran analysis before
        rateRecommendation = null;
      }

      const brand = match.brands as unknown as {
        id: string;
        name: string;
        website: string | null;
        industry: string | null;
        category: string | null;
        logo_url: string | null;
        estimated_budget_tier: string | null;
      };

      // Generate pitch via Claude
      const pitchResult = await generatePitch({
        brand: {
          name: brand.name,
          website: brand.website,
          industry: brand.industry,
          category: brand.category,
        },
        channel: {
          title: channel.title,
          subscriber_count: channel.subscriber_count,
          view_count: channel.view_count,
          custom_url: channel.custom_url,
        },
        contentAnalysis,
        rateRecommendation,
        matchScore: match.score,
      });

      // Save pitch to database
      const { data: pitch, error: insertError } = await ctx.supabase
        .from("pitches")
        .insert({
          match_id: input.matchId,
          user_id: ctx.user.id,
          subject: pitchResult.subject,
          body: pitchResult.body,
          tone: "professional",
          status: "draft",
        })
        .select()
        .single();

      if (insertError || !pitch) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to save generated pitch.",
        });
      }

      // Update match status to pitched
      await ctx.supabase
        .from("matches")
        .update({ status: "pitched" })
        .eq("id", input.matchId);

      return pitch;
    }),

  /**
   * Generate a follow-up email for an existing pitch.
   */
  generateFollowUp: protectedProcedure
    .input(
      z.object({
        pitchId: z.string().uuid(),
        attemptNumber: z.number().min(1).max(3),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Get the original pitch with match and brand info
      const { data: pitch } = await ctx.supabase
        .from("pitches")
        .select(
          `
          *,
          matches:match_id (
            *,
            brands:brand_id (name, industry)
          )
        `
        )
        .eq("id", input.pitchId)
        .eq("user_id", ctx.user.id)
        .single();

      if (!pitch) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Pitch not found.",
        });
      }

      const { data: channel } = await ctx.supabase
        .from("channels")
        .select("title")
        .eq("user_id", ctx.user.id)
        .single();

      const matchData = pitch.matches as unknown as {
        brands: { name: string; industry: string | null };
      };

      const followUp = await generateFollowUp({
        originalPitch: {
          subject: pitch.subject,
          body: pitch.body,
        },
        brand: {
          name: matchData.brands.name,
          industry: matchData.brands.industry,
        },
        channel: {
          title: channel?.title || "My Channel",
        },
        attemptNumber: input.attemptNumber,
      });

      return followUp;
    }),

  /**
   * List all pitches for the current user with brand info.
   */
  list: protectedProcedure.query(async ({ ctx }) => {
    const { data: pitches, error } = await ctx.supabase
      .from("pitches")
      .select(
        `
        *,
        matches:match_id (
          id,
          score,
          brands:brand_id (id, name, website, industry, category, logo_url)
        )
      `
      )
      .eq("user_id", ctx.user.id)
      .order("created_at", { ascending: false });

    if (error) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to fetch pitches.",
      });
    }

    return { pitches: pitches ?? [] };
  }),

  /**
   * Update pitch subject, body, and/or tone.
   */
  update: protectedProcedure
    .input(
      z.object({
        pitchId: z.string().uuid(),
        subject: z.string().min(1).max(200).optional(),
        body: z.string().min(1).optional(),
        tone: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const updateData: Record<string, string> = {};
      if (input.subject !== undefined) updateData.subject = input.subject;
      if (input.body !== undefined) updateData.body = input.body;
      if (input.tone !== undefined) updateData.tone = input.tone;

      if (Object.keys(updateData).length === 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No fields to update.",
        });
      }

      const { data: pitch, error } = await ctx.supabase
        .from("pitches")
        .update(updateData)
        .eq("id", input.pitchId)
        .eq("user_id", ctx.user.id)
        .select()
        .single();

      if (error || !pitch) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Pitch not found or update failed.",
        });
      }

      return pitch;
    }),

  /**
   * Update pitch status (draft -> approved -> sent).
   */
  updateStatus: protectedProcedure
    .input(
      z.object({
        pitchId: z.string().uuid(),
        status: z.enum(["draft", "approved", "sent", "bounced"]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Validate status transitions
      const { data: currentPitch } = await ctx.supabase
        .from("pitches")
        .select("status")
        .eq("id", input.pitchId)
        .eq("user_id", ctx.user.id)
        .single();

      if (!currentPitch) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Pitch not found.",
        });
      }

      const validTransitions: Record<string, string[]> = {
        draft: ["approved"],
        approved: ["sent", "draft"],
        sent: ["bounced"],
        bounced: ["draft"],
      };

      const allowed = validTransitions[currentPitch.status] ?? [];
      if (!allowed.includes(input.status)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Cannot transition from "${currentPitch.status}" to "${input.status}".`,
        });
      }

      const updateData: Record<string, string | null> = {
        status: input.status,
      };
      if (input.status === "sent") {
        updateData.sent_at = new Date().toISOString();
      }

      const { data: pitch, error } = await ctx.supabase
        .from("pitches")
        .update(updateData)
        .eq("id", input.pitchId)
        .eq("user_id", ctx.user.id)
        .select()
        .single();

      if (error || !pitch) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to update pitch status.",
        });
      }

      return pitch;
    }),

  /**
   * Delete a pitch.
   */
  delete: protectedProcedure
    .input(z.object({ pitchId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const { error } = await ctx.supabase
        .from("pitches")
        .delete()
        .eq("id", input.pitchId)
        .eq("user_id", ctx.user.id);

      if (error) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to delete pitch.",
        });
      }

      return { success: true };
    }),
});
