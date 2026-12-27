import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { TRPCError } from "@trpc/server";

// Default preferences when none exist yet
const DEFAULT_PREFERENCES = {
  min_rate: 0,
  excluded_categories: [] as string[],
  notifications: {
    email_matches: true,
    email_pitches: true,
    email_deals: true,
    email_weekly_digest: false,
  },
};

export type UserPreferences = typeof DEFAULT_PREFERENCES;

export const settingsRouter = router({
  /**
   * Get the current user's profile from Supabase auth + users table.
   */
  getProfile: protectedProcedure.query(async ({ ctx }) => {
    const { data: profile } = await ctx.supabase
      .from("users")
      .select("*")
      .eq("id", ctx.user.id)
      .single();

    return {
      id: ctx.user.id,
      email: ctx.user.email ?? "",
      full_name: profile?.full_name ?? ctx.user.user_metadata?.full_name ?? null,
      avatar_url: profile?.avatar_url ?? ctx.user.user_metadata?.avatar_url ?? null,
      created_at: profile?.created_at ?? ctx.user.created_at,
    };
  }),

  /**
   * Update user profile fields (full_name, avatar_url).
   */
  updateProfile: protectedProcedure
    .input(
      z.object({
        full_name: z.string().max(100).optional(),
        avatar_url: z.string().url().optional().or(z.literal("")),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Update the users table
      const { error } = await ctx.supabase
        .from("users")
        .update({
          full_name: input.full_name,
          avatar_url: input.avatar_url || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", ctx.user.id);

      if (error) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to update profile.",
        });
      }

      // Also update Supabase auth metadata so sidebar/layout picks it up
      await ctx.supabase.auth.updateUser({
        data: {
          full_name: input.full_name,
          avatar_url: input.avatar_url || null,
        },
      });

      return { success: true };
    }),

  /**
   * Get the user's connected channel with settings.
   */
  getChannel: protectedProcedure.query(async ({ ctx }) => {
    const { data: channel } = await ctx.supabase
      .from("channels")
      .select("*")
      .eq("user_id", ctx.user.id)
      .single();

    return channel;
  }),

  /**
   * Disconnect the user's YouTube channel.
   */
  disconnectChannel: protectedProcedure.mutation(async ({ ctx }) => {
    // First check if a channel exists
    const { data: channel } = await ctx.supabase
      .from("channels")
      .select("id")
      .eq("user_id", ctx.user.id)
      .single();

    if (!channel) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "No channel connected to disconnect.",
      });
    }

    // Delete associated videos first
    await ctx.supabase.from("videos").delete().eq("channel_id", channel.id);

    // Delete associated matches
    await ctx.supabase.from("matches").delete().eq("channel_id", channel.id);

    // Delete the channel
    const { error } = await ctx.supabase
      .from("channels")
      .delete()
      .eq("user_id", ctx.user.id);

    if (error) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to disconnect channel.",
      });
    }

    return { success: true };
  }),

  /**
   * Get user preferences (notification settings, rate preferences, excluded brands).
   * Stores in the users table preferences JSON column. Returns defaults if not set.
   */
  getPreferences: protectedProcedure.query(async ({ ctx }) => {
    const { data: user } = await ctx.supabase
      .from("users")
      .select("preferences")
      .eq("id", ctx.user.id)
      .single();

    if (!user?.preferences) {
      return DEFAULT_PREFERENCES;
    }

    // Merge with defaults so new fields are always present
    const stored = user.preferences as Partial<UserPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...stored,
      notifications: {
        ...DEFAULT_PREFERENCES.notifications,
        ...(stored.notifications ?? {}),
      },
    };
  }),

  /**
   * Update user preferences.
   */
  updatePreferences: protectedProcedure
    .input(
      z.object({
        min_rate: z.number().min(0).optional(),
        excluded_categories: z.array(z.string()).optional(),
        notifications: z
          .object({
            email_matches: z.boolean().optional(),
            email_pitches: z.boolean().optional(),
            email_deals: z.boolean().optional(),
            email_weekly_digest: z.boolean().optional(),
          })
          .optional(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      // Get current preferences to merge
      const { data: user } = await ctx.supabase
        .from("users")
        .select("preferences")
        .eq("id", ctx.user.id)
        .single();

      const current = (user?.preferences as Partial<UserPreferences>) ?? DEFAULT_PREFERENCES;
      const updated = {
        ...DEFAULT_PREFERENCES,
        ...current,
        ...input,
        notifications: {
          ...DEFAULT_PREFERENCES.notifications,
          ...(current.notifications ?? {}),
          ...(input.notifications ?? {}),
        },
      };

      const { error } = await ctx.supabase
        .from("users")
        .update({
          preferences: updated,
          updated_at: new Date().toISOString(),
        })
        .eq("id", ctx.user.id);

      if (error) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to update preferences.",
        });
      }

      return { success: true };
    }),
});
