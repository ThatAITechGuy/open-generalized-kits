import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { TRPCError } from "@trpc/server";
import { sendAgentMessage, createRateResponse, createRejection, createAcceptance, createHandoff } from "@/lib/agent-client";
import { createMessage, setAgentIdentity, type AgentIdentity, type AgentMessage, type RateResponsePayload } from "@/lib/agent-protocol";

function buildCreatorIdentity(userId: string, channel: Record<string, unknown>): AgentIdentity {
  return {
    agent_id: `creator:${userId}`,
    type: "creator",
    name: channel.title as string,
    platform: "sponsoragent",
    endpoint: `${process.env.NEXT_PUBLIC_APP_URL}/api/agent`,
    verified: true,
    capabilities: ["negotiate", "counter", "rate_card", "media_kit"],
    metadata: {
      type: "creator",
      youtube_channel_id: channel.youtube_channel_id as string,
      subscriber_count: channel.subscriber_count as number,
    },
  };
}

export const agentRouter = router({
  /**
   * Get all agent conversations for the current user.
   */
  getConversations: protectedProcedure.query(async ({ ctx }) => {
    const { data } = await ctx.supabase
      .from("agent_conversations")
      .select("*")
      .eq("user_id", ctx.user.id)
      .order("last_message_at", { ascending: false });

    return data ?? [];
  }),

  /**
   * Get messages in a conversation thread.
   */
  getThreadMessages: protectedProcedure
    .input(z.object({ threadId: z.string() }))
    .query(async ({ ctx, input }) => {
      const { data } = await ctx.supabase
        .from("agent_messages")
        .select("*")
        .eq("user_id", ctx.user.id)
        .eq("thread_id", input.threadId)
        .order("created_at", { ascending: true });

      return data ?? [];
    }),

  /**
   * Get pending inbound messages (inbox).
   */
  getInbox: protectedProcedure.query(async ({ ctx }) => {
    const { data } = await ctx.supabase
      .from("agent_messages")
      .select("*")
      .eq("user_id", ctx.user.id)
      .eq("direction", "inbound")
      .eq("status", "pending")
      .order("created_at", { ascending: false });

    return data ?? [];
  }),

  /**
   * Get inbox stats (unread counts by priority).
   */
  getInboxStats: protectedProcedure.query(async ({ ctx }) => {
    const { data } = await ctx.supabase
      .from("agent_messages")
      .select("priority")
      .eq("user_id", ctx.user.id)
      .eq("direction", "inbound")
      .eq("status", "pending");

    const messages = data ?? [];
    return {
      total: messages.length,
      high: messages.filter((m: { priority: string }) => m.priority === "high").length,
      medium: messages.filter((m: { priority: string }) => m.priority === "medium").length,
      low: messages.filter((m: { priority: string }) => m.priority === "low").length,
    };
  }),

  /**
   * Get known agents from the registry.
   */
  getRegistry: protectedProcedure.query(async ({ ctx }) => {
    const { data } = await ctx.supabase
      .from("agent_registry")
      .select("*")
      .order("last_seen_at", { ascending: false });

    return data ?? [];
  }),

  /**
   * Approve and send a response to an agent message.
   */
  respondToMessage: protectedProcedure
    .input(z.object({
      messageId: z.string(),
      responseType: z.enum(["accept", "reject", "counter", "rate_card", "handoff", "message"]),
      payload: z.record(z.string(), z.unknown()).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Get the original message
      const { data: originalMsg } = await ctx.supabase
        .from("agent_messages")
        .select("*")
        .eq("id", input.messageId)
        .eq("user_id", ctx.user.id)
        .single();

      if (!originalMsg) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Message not found." });
      }

      // Get creator's channel for identity
      const { data: channel } = await ctx.supabase
        .from("channels")
        .select("*")
        .eq("user_id", ctx.user.id)
        .single();

      if (!channel) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "No channel connected." });
      }

      // Set up agent identity
      const identity = buildCreatorIdentity(ctx.user.id, channel);
      setAgentIdentity(identity);

      // Look up the sender agent's endpoint
      const { data: senderAgent } = await ctx.supabase
        .from("agent_registry")
        .select("endpoint")
        .eq("agent_id", originalMsg.from_agent_id)
        .single();

      const recipientEndpoint = senderAgent?.endpoint;
      const to = {
        agent_id: originalMsg.from_agent_id,
        endpoint: recipientEndpoint || undefined,
      };

      // Build the original message object for reply helpers
      const origMessage = {
        message_id: originalMsg.message_id,
        thread_id: originalMsg.thread_id,
        from: { agent_id: originalMsg.from_agent_id },
        payload: originalMsg.payload,
      } as AgentMessage;

      let responseMessage: AgentMessage | null = null;

      switch (input.responseType) {
        case "accept":
          responseMessage = createAcceptance(
            to as { agent_id: string; endpoint: string },
            origMessage,
            (input.payload?.message as string) || "We accept the proposed terms."
          );
          break;

        case "reject":
          responseMessage = createRejection(
            to as { agent_id: string; endpoint: string },
            origMessage,
            (input.payload?.reason as string) || "Not a fit at this time."
          );
          break;

        case "rate_card":
          responseMessage = createRateResponse(
            to as { agent_id: string; endpoint: string },
            input.payload as unknown as RateResponsePayload,
            origMessage
          );
          break;

        case "handoff":
          responseMessage = createHandoff(
            to as { agent_id: string; endpoint: string },
            {
              reason: (input.payload?.reason as string) || "Creator would like to discuss directly.",
              contact_email: ctx.user.email || undefined,
              conversation_summary: `Thread ${originalMsg.thread_id}`,
            },
            originalMsg.thread_id
          );
          break;

        case "message":
          responseMessage = createMessage(
            "message",
            to,
            { message: input.payload?.message || "" },
            {
              thread_id: originalMsg.thread_id,
              in_reply_to: originalMsg.message_id,
              requires_human_approval: false,
            }
          );
          break;

        default:
          throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid response type." });
      }

      if (!responseMessage) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Failed to create response." });
      }

      // Store outbound message
      await ctx.supabase.from("agent_messages").insert({
        user_id: ctx.user.id,
        message_id: responseMessage.message_id,
        thread_id: responseMessage.thread_id,
        in_reply_to: responseMessage.in_reply_to || null,
        direction: "outbound",
        message_type: responseMessage.type,
        from_agent_id: identity.agent_id,
        from_agent_name: identity.name,
        to_agent_id: originalMsg.from_agent_id,
        payload: responseMessage.payload as Record<string, unknown>,
        status: "approved",
        requires_human_approval: false,
        priority: "medium",
        summary: `Response: ${input.responseType}`,
      });

      // Mark original as read
      await ctx.supabase
        .from("agent_messages")
        .update({ status: "read", human_approved_at: new Date().toISOString() })
        .eq("id", input.messageId);

      // Send to the remote agent (if endpoint exists)
      let sendResult = null;
      if (recipientEndpoint) {
        sendResult = await sendAgentMessage(responseMessage);

        // Update status based on send result
        await ctx.supabase
          .from("agent_messages")
          .update({ status: sendResult.success ? "sent" : "failed" })
          .eq("message_id", responseMessage.message_id);
      }

      // Update conversation
      await ctx.supabase
        .from("agent_conversations")
        .update({
          message_count: (originalMsg as Record<string, unknown>).message_count as number + 1 || 2,
          last_message_at: new Date().toISOString(),
          status: input.responseType === "reject" ? "rejected" : "active",
        })
        .eq("thread_id", originalMsg.thread_id);

      return {
        sent: !!sendResult?.success,
        message_id: responseMessage.message_id,
        error: sendResult?.error,
      };
    }),

  /**
   * Send a proactive outbound message to a brand agent.
   */
  sendOutbound: protectedProcedure
    .input(z.object({
      toAgentId: z.string(),
      type: z.enum(["inquiry", "proposal", "message"]),
      payload: z.record(z.string(), z.unknown()),
      threadId: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { data: channel } = await ctx.supabase
        .from("channels")
        .select("*")
        .eq("user_id", ctx.user.id)
        .single();

      if (!channel) {
        throw new TRPCError({ code: "PRECONDITION_FAILED", message: "No channel connected." });
      }

      const identity = buildCreatorIdentity(ctx.user.id, channel);
      setAgentIdentity(identity);

      // Look up target agent
      const { data: targetAgent } = await ctx.supabase
        .from("agent_registry")
        .select("*")
        .eq("agent_id", input.toAgentId)
        .single();

      const to = {
        agent_id: input.toAgentId,
        endpoint: targetAgent?.endpoint,
      };

      const message = createMessage(
        input.type,
        to,
        input.payload,
        { thread_id: input.threadId, requires_human_approval: false }
      );

      // Store outbound
      await ctx.supabase.from("agent_messages").insert({
        user_id: ctx.user.id,
        message_id: message.message_id,
        thread_id: message.thread_id,
        direction: "outbound",
        message_type: message.type,
        from_agent_id: identity.agent_id,
        from_agent_name: identity.name,
        to_agent_id: input.toAgentId,
        payload: message.payload as Record<string, unknown>,
        status: "approved",
        requires_human_approval: false,
        priority: "medium",
        summary: `Outbound ${input.type} to ${targetAgent?.name || input.toAgentId}`,
      });

      // Send if endpoint exists
      let sendResult = null;
      if (targetAgent?.endpoint) {
        sendResult = await sendAgentMessage(message);
        await ctx.supabase
          .from("agent_messages")
          .update({ status: sendResult.success ? "sent" : "failed" })
          .eq("message_id", message.message_id);
      }

      return {
        sent: !!sendResult?.success,
        message_id: message.message_id,
        thread_id: message.thread_id,
        error: sendResult?.error,
      };
    }),
});
