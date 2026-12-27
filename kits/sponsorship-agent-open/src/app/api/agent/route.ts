/**
 * Agent-to-Agent Communication Webhook
 *
 * POST /api/agent — Receive messages from external agents
 * GET  /api/agent — Discovery endpoint (returns this agent's capabilities)
 *
 * This endpoint is the public interface for brand-side agents (Agentio,
 * Stormy, Retrograde, etc.) to communicate with creator agents on our platform.
 */

import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  PROTOCOL_VERSION,
  validateMessage,
  type AgentMessage,
} from "@/lib/agent-protocol";
import { processInboundMessage } from "@/lib/agent-client";

// Use service role for inbound messages (external agents don't have user sessions)
function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  if (!url || !key) throw new Error("Supabase service role not configured");
  return createClient(url, key);
}

/**
 * GET /api/agent — Discovery endpoint
 *
 * External agents can query this to discover our capabilities.
 */
export async function GET() {
  return NextResponse.json({
    protocol: PROTOCOL_VERSION,
    agent_type: "platform",
    platform: "sponsoragent",
    name: "SponsorAgent",
    description: "AI sponsorship manager for YouTube creators. Handles inbound brand proposals, rate negotiations, and deal management.",
    capabilities: [
      "negotiate",
      "counter",
      "rate_card",
      "media_kit",
      "analytics",
    ],
    supported_message_types: [
      "proposal",
      "counter_proposal",
      "inquiry",
      "rate_request",
      "media_kit_request",
      "accept",
      "reject",
      "status_update",
      "capability_query",
      "handoff",
    ],
    supported_integration_types: [
      "dedicated",
      "integration",
      "mention",
      "shorts",
      "live",
    ],
    contact: {
      endpoint: `${process.env.NEXT_PUBLIC_APP_URL}/api/agent`,
      method: "POST",
      content_type: "application/json",
    },
    humans_in_the_loop: true,
    documentation: "https://github.com/ThatAITechGuy/open-generalized-kits/blob/main/kits/sponsorship-agent-open/docs/agent-protocol.md",
  });
}

/**
 * POST /api/agent — Receive inbound agent messages
 *
 * Validates the message, routes it to the appropriate creator,
 * and stores it for human review.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Validate message format
    const validation = validateMessage(body);
    if (!validation.valid) {
      return NextResponse.json(
        {
          error: "Invalid message format",
          details: validation.errors,
          protocol: PROTOCOL_VERSION,
        },
        { status: 400 }
      );
    }

    const message = body as AgentMessage;

    // Process the message to determine priority and action
    const processed = processInboundMessage(message);
    if ("error" in processed) {
      return NextResponse.json(
        { error: processed.error, protocol: PROTOCOL_VERSION },
        { status: 400 }
      );
    }

    const supabase = getServiceClient();

    // Determine which creator this message is for
    // The `to.agent_id` should be in format "creator:<user_id>" or a channel-based lookup
    let userId: string | null = null;

    const toAgentId = message.to.agent_id;
    if (toAgentId.startsWith("creator:")) {
      userId = toAgentId.replace("creator:", "");
    } else {
      // Try to look up by channel ID
      const { data: channel } = await supabase
        .from("channels")
        .select("user_id")
        .eq("youtube_channel_id", toAgentId)
        .single();

      userId = channel?.user_id ?? null;
    }

    if (!userId) {
      return NextResponse.json(
        {
          error: "Unknown recipient. Agent ID should be 'creator:<user_id>' or a YouTube channel ID.",
          protocol: PROTOCOL_VERSION,
        },
        { status: 404 }
      );
    }

    // Store the message
    const { error: msgError } = await supabase.from("agent_messages").insert({
      user_id: userId,
      message_id: message.message_id,
      thread_id: message.thread_id,
      in_reply_to: message.in_reply_to || null,
      direction: "inbound",
      message_type: message.type,
      from_agent_id: message.from.agent_id,
      from_agent_name: message.from.name,
      to_agent_id: message.to.agent_id,
      payload: message.payload,
      status: "pending",
      requires_human_approval: message.requires_human_approval,
      priority: processed.priority,
      summary: processed.summary,
    });

    if (msgError) {
      console.error("Failed to store agent message:", msgError);
      return NextResponse.json(
        { error: "Failed to process message", protocol: PROTOCOL_VERSION },
        { status: 500 }
      );
    }

    // Upsert conversation thread
    const { data: existingThread } = await supabase
      .from("agent_conversations")
      .select("id, message_count")
      .eq("thread_id", message.thread_id)
      .single();

    if (existingThread) {
      await supabase
        .from("agent_conversations")
        .update({
          message_count: existingThread.message_count + 1,
          last_message_at: new Date().toISOString(),
        })
        .eq("id", existingThread.id);
    } else {
      await supabase.from("agent_conversations").insert({
        user_id: userId,
        thread_id: message.thread_id,
        remote_agent_id: message.from.agent_id,
        remote_agent_name: message.from.name,
        remote_agent_type: message.from.type,
        subject: processed.summary,
        status: "active",
        message_count: 1,
        last_message_at: new Date().toISOString(),
      });
    }

    // Register the sender agent if not known
    await supabase.from("agent_registry").upsert(
      {
        agent_id: message.from.agent_id,
        agent_type: message.from.type,
        name: message.from.name,
        platform: message.from.platform,
        endpoint: message.from.endpoint,
        public_key: message.from.public_key || null,
        verified: message.from.verified,
        capabilities: message.from.capabilities,
        metadata: message.from.metadata,
        last_seen_at: new Date().toISOString(),
      },
      { onConflict: "agent_id" }
    );

    // Return acknowledgment
    return NextResponse.json({
      protocol: PROTOCOL_VERSION,
      status: "received",
      message_id: message.message_id,
      thread_id: message.thread_id,
      requires_human_approval: true,
      estimated_response_time: "24h",
      note: "Message received and queued for creator review. All binding actions require human approval.",
    });
  } catch (error) {
    console.error("Agent webhook error:", error);
    return NextResponse.json(
      { error: "Internal server error", protocol: PROTOCOL_VERSION },
      { status: 500 }
    );
  }
}
