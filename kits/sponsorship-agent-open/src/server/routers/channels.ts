import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { resolveChannel, fetchChannelVideos, parseDuration } from "@/lib/youtube";
import { fetchTranscriptsBatch } from "@/lib/transcript";
import { analyzeContentBatch, generateRateRecommendation } from "@/lib/anthropic";
import { TRPCError } from "@trpc/server";

export const channelsRouter = router({
  /**
   * Get the current user's connected channel.
   */
  get: protectedProcedure.query(async ({ ctx }) => {
    const { data: channel } = await ctx.supabase
      .from("channels")
      .select("*")
      .eq("user_id", ctx.user.id)
      .single();

    return channel;
  }),

  /**
   * Connect a YouTube channel by URL/handle.
   * Fetches channel data from YouTube API and stores it.
   */
  connect: protectedProcedure
    .input(z.object({ input: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      // Check if user already has a channel
      const { data: existing } = await ctx.supabase
        .from("channels")
        .select("id")
        .eq("user_id", ctx.user.id)
        .single();

      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "You already have a connected channel. Disconnect first to connect a new one.",
        });
      }

      // Resolve the YouTube channel
      const ytChannel = await resolveChannel(input.input);
      if (!ytChannel) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Could not find a YouTube channel matching that input. Try a channel URL, @handle, or channel name.",
        });
      }

      // Check if this YouTube channel is already connected by another user
      const { data: taken } = await ctx.supabase
        .from("channels")
        .select("id")
        .eq("youtube_channel_id", ytChannel.id)
        .single();

      if (taken) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "This YouTube channel is already connected to another account.",
        });
      }

      // Insert channel record
      const { data: channel, error } = await ctx.supabase
        .from("channels")
        .insert({
          user_id: ctx.user.id,
          youtube_channel_id: ytChannel.id,
          title: ytChannel.snippet.title,
          description: ytChannel.snippet.description || null,
          subscriber_count: parseInt(ytChannel.statistics.subscriberCount || "0", 10),
          video_count: parseInt(ytChannel.statistics.videoCount || "0", 10),
          view_count: parseInt(ytChannel.statistics.viewCount || "0", 10),
          thumbnail_url: ytChannel.snippet.thumbnails?.high?.url || null,
          custom_url: ytChannel.snippet.customUrl || null,
          last_synced_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to save channel data.",
        });
      }

      return channel;
    }),

  /**
   * Disconnect the current channel.
   */
  disconnect: protectedProcedure.mutation(async ({ ctx }) => {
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
   * Sync videos from the connected channel.
   * Fetches latest videos, transcripts, and stores them.
   */
  syncVideos: protectedProcedure.mutation(async ({ ctx }) => {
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

    // Fetch latest 50 videos from YouTube
    const ytVideos = await fetchChannelVideos(channel.youtube_channel_id, 50);

    if (ytVideos.length === 0) {
      return { synced: 0, transcripts: 0 };
    }

    // Upsert videos into database
    const videoRows = ytVideos.map((v) => ({
      channel_id: channel.id,
      youtube_video_id: v.id,
      title: v.snippet.title,
      description: v.snippet.description || null,
      published_at: v.snippet.publishedAt,
      view_count: parseInt(v.statistics.viewCount || "0", 10),
      like_count: parseInt(v.statistics.likeCount || "0", 10),
      comment_count: parseInt(v.statistics.commentCount || "0", 10),
      duration_seconds: parseDuration(v.contentDetails.duration),
      thumbnail_url: v.snippet.thumbnails?.high?.url || null,
    }));

    // Upsert (insert or update on conflict)
    const { error: insertError } = await ctx.supabase
      .from("videos")
      .upsert(videoRows, { onConflict: "youtube_video_id" });

    if (insertError) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Failed to save video data.",
      });
    }

    // Fetch transcripts for videos that don't have them yet
    const { data: videosWithoutTranscripts } = await ctx.supabase
      .from("videos")
      .select("id, youtube_video_id")
      .eq("channel_id", channel.id)
      .is("transcript", null)
      .limit(50);

    let transcriptCount = 0;
    if (videosWithoutTranscripts && videosWithoutTranscripts.length > 0) {
      const videoIds = videosWithoutTranscripts.map(
        (v: { youtube_video_id: string }) => v.youtube_video_id
      );
      const transcripts = await fetchTranscriptsBatch(videoIds);

      for (const video of videosWithoutTranscripts) {
        const transcript = transcripts.get(video.youtube_video_id);
        if (transcript) {
          await ctx.supabase
            .from("videos")
            .update({ transcript })
            .eq("id", video.id);
          transcriptCount++;
        }
      }
    }

    // Update channel last_synced_at
    await ctx.supabase
      .from("channels")
      .update({ last_synced_at: new Date().toISOString() })
      .eq("id", channel.id);

    return { synced: ytVideos.length, transcripts: transcriptCount };
  }),

  /**
   * Run content analysis on the channel's videos using Claude.
   * Returns content intelligence: niche, brand mentions, topics, etc.
   */
  analyzeContent: protectedProcedure.mutation(async ({ ctx }) => {
    const { data: channel } = await ctx.supabase
      .from("channels")
      .select("*")
      .eq("user_id", ctx.user.id)
      .single();

    if (!channel) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "No channel connected.",
      });
    }

    // Get videos with transcripts
    const { data: videos } = await ctx.supabase
      .from("videos")
      .select("title, description, transcript, view_count, youtube_video_id")
      .eq("channel_id", channel.id)
      .order("view_count", { ascending: false })
      .limit(50);

    if (!videos || videos.length === 0) {
      throw new TRPCError({
        code: "PRECONDITION_FAILED",
        message: "No videos found. Sync your channel first.",
      });
    }

    // Run content analysis via Claude
    const analysis = await analyzeContentBatch(
      videos.map((v) => ({
        title: v.title,
        description: v.description,
        transcript: v.transcript,
        viewCount: v.view_count,
      }))
    );

    // Calculate average views for rate recommendation
    const avgViews = Math.round(
      videos.reduce((sum, v) => sum + v.view_count, 0) / videos.length
    );
    const totalLikes = videos.reduce(
      (sum, v) => sum + ((v as Record<string, number>).like_count || 0),
      0
    );
    const totalViews = videos.reduce((sum, v) => sum + v.view_count, 0);
    const engagementRate = totalViews > 0 ? totalLikes / totalViews : 0;

    // Generate rate recommendation
    const rates = await generateRateRecommendation({
      subscriberCount: channel.subscriber_count,
      avgViews,
      engagementRate,
      niche: analysis.niche,
    });

    // Mark videos as analyzed
    const videoIds = videos.map((v) => v.youtube_video_id);
    await ctx.supabase
      .from("videos")
      .update({ analyzed_at: new Date().toISOString() })
      .in("youtube_video_id", videoIds);

    return {
      analysis,
      rates,
      stats: {
        videosAnalyzed: videos.length,
        avgViews,
        engagementRate,
        subscriberCount: channel.subscriber_count,
      },
    };
  }),

  /**
   * Get videos for the connected channel.
   */
  getVideos: protectedProcedure
    .input(
      z.object({
        limit: z.number().min(1).max(100).default(50),
        offset: z.number().min(0).default(0),
      }).optional()
    )
    .query(async ({ ctx, input }) => {
      const limit = input?.limit ?? 50;
      const offset = input?.offset ?? 0;

      const { data: channel } = await ctx.supabase
        .from("channels")
        .select("id")
        .eq("user_id", ctx.user.id)
        .single();

      if (!channel) return { videos: [], total: 0 };

      const { data: videos, count } = await ctx.supabase
        .from("videos")
        .select("*", { count: "exact" })
        .eq("channel_id", channel.id)
        .order("published_at", { ascending: false })
        .range(offset, offset + limit - 1);

      return { videos: videos ?? [], total: count ?? 0 };
    }),
});
