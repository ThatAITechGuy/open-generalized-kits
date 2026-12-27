import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { TRPCError } from "@trpc/server";
import type { DealStage } from "@/types/database";

const DEAL_STAGES: DealStage[] = [
  "researching",
  "drafting",
  "sent",
  "follow_up",
  "responded",
  "negotiating",
  "closed_won",
  "closed_lost",
];

const VALID_STAGE_TRANSITIONS: Record<DealStage, DealStage[]> = {
  researching: ["drafting", "closed_lost"],
  drafting: ["sent", "researching", "closed_lost"],
  sent: ["follow_up", "responded", "closed_lost"],
  follow_up: ["responded", "closed_lost"],
  responded: ["negotiating", "closed_won", "closed_lost"],
  negotiating: ["closed_won", "closed_lost"],
  closed_won: [],
  closed_lost: ["researching"],
};

export const dealsRouter = router({
  /**
   * List all deals for the current user with brand and pitch info.
   */
  list: protectedProcedure.query(async ({ ctx }) => {
    const { data: deals, error } = await ctx.supabase
      .from("deals")
      .select(
        `
        *,
        brands:brand_id (id, name, website, industry, category, logo_url),
        pitches:pitch_id (id, subject, body, status, sent_at)
      `
      )
      .eq("user_id", ctx.user.id)
      .order("updated_at", { ascending: false });

    if (error) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to fetch deals.",
      });
    }

    return { deals: deals ?? [] };
  }),

  /**
   * Create a deal from an approved pitch.
   */
  create: protectedProcedure
    .input(
      z.object({
        pitchId: z.string().uuid(),
        rateProposed: z.number().positive().optional(),
        integrationType: z.string().optional(),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Get the pitch with match/brand info
      const { data: pitch } = await ctx.supabase
        .from("pitches")
        .select(
          `
          *,
          matches:match_id (
            brand_id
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

      if (pitch.status !== "approved" && pitch.status !== "sent") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Can only create a deal from an approved or sent pitch.",
        });
      }

      const matchData = pitch.matches as unknown as { brand_id: string };

      // Check for existing deal on this pitch
      const { data: existingDeal } = await ctx.supabase
        .from("deals")
        .select("id")
        .eq("pitch_id", input.pitchId)
        .single();

      if (existingDeal) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "A deal already exists for this pitch.",
        });
      }

      const { data: deal, error } = await ctx.supabase
        .from("deals")
        .insert({
          pitch_id: input.pitchId,
          user_id: ctx.user.id,
          brand_id: matchData.brand_id,
          stage: "researching" as DealStage,
          rate_proposed: input.rateProposed ?? null,
          integration_type: input.integrationType ?? null,
          notes: input.notes ?? null,
        })
        .select()
        .single();

      if (error || !deal) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to create deal.",
        });
      }

      return deal;
    }),

  /**
   * Move a deal through pipeline stages.
   */
  updateStage: protectedProcedure
    .input(
      z.object({
        dealId: z.string().uuid(),
        stage: z.enum(DEAL_STAGES as [DealStage, ...DealStage[]]),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { data: currentDeal } = await ctx.supabase
        .from("deals")
        .select("stage")
        .eq("id", input.dealId)
        .eq("user_id", ctx.user.id)
        .single();

      if (!currentDeal) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Deal not found.",
        });
      }

      const currentStage = currentDeal.stage as DealStage;
      const allowed = VALID_STAGE_TRANSITIONS[currentStage] ?? [];
      if (!allowed.includes(input.stage)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Cannot transition from "${currentStage}" to "${input.stage}".`,
        });
      }

      const { data: deal, error } = await ctx.supabase
        .from("deals")
        .update({
          stage: input.stage,
          updated_at: new Date().toISOString(),
        })
        .eq("id", input.dealId)
        .eq("user_id", ctx.user.id)
        .select()
        .single();

      if (error || !deal) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to update deal stage.",
        });
      }

      return deal;
    }),

  /**
   * Update deal details (rates, notes, integration type).
   */
  update: protectedProcedure
    .input(
      z.object({
        dealId: z.string().uuid(),
        rateProposed: z.number().positive().optional(),
        rateOffered: z.number().positive().optional(),
        rateFinal: z.number().positive().optional(),
        integrationType: z.string().optional(),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const updateData: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };

      if (input.rateProposed !== undefined)
        updateData.rate_proposed = input.rateProposed;
      if (input.rateOffered !== undefined)
        updateData.rate_offered = input.rateOffered;
      if (input.rateFinal !== undefined)
        updateData.rate_final = input.rateFinal;
      if (input.integrationType !== undefined)
        updateData.integration_type = input.integrationType;
      if (input.notes !== undefined) updateData.notes = input.notes;

      const { data: deal, error } = await ctx.supabase
        .from("deals")
        .update(updateData)
        .eq("id", input.dealId)
        .eq("user_id", ctx.user.id)
        .select()
        .single();

      if (error || !deal) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Deal not found or update failed.",
        });
      }

      return deal;
    }),

  /**
   * Get deal pipeline stats: total deals, open, won, lost, total revenue.
   */
  getStats: protectedProcedure.query(async ({ ctx }) => {
    const { data: deals } = await ctx.supabase
      .from("deals")
      .select("stage, rate_final, rate_proposed")
      .eq("user_id", ctx.user.id);

    if (!deals || deals.length === 0) {
      return {
        total: 0,
        open: 0,
        won: 0,
        lost: 0,
        totalRevenue: 0,
        totalProposed: 0,
        winRate: 0,
      };
    }

    const closedStages: DealStage[] = ["closed_won", "closed_lost"];
    const won = deals.filter((d) => d.stage === "closed_won");
    const lost = deals.filter((d) => d.stage === "closed_lost");
    const open = deals.filter((d) => !closedStages.includes(d.stage as DealStage));

    const totalRevenue = won.reduce(
      (sum, d) => sum + (d.rate_final ?? d.rate_proposed ?? 0),
      0
    );
    const totalProposed = deals.reduce(
      (sum, d) => sum + (d.rate_proposed ?? 0),
      0
    );

    const closedCount = won.length + lost.length;
    const winRate = closedCount > 0 ? (won.length / closedCount) * 100 : 0;

    return {
      total: deals.length,
      open: open.length,
      won: won.length,
      lost: lost.length,
      totalRevenue,
      totalProposed,
      winRate: Math.round(winRate),
    };
  }),
});
