/**
 * Agent Communication Client
 *
 * Handles outbound communication with other agents (brand-side agents,
 * platform agents, etc.) and processes inbound messages.
 */

import type {
  AgentMessage,
  AgentIdentity,
  MessageType,
  ProposalPayload,
  CounterProposalPayload,
  InquiryPayload,
  RateResponsePayload,
  HandoffPayload,
} from "./agent-protocol";
import {
  PROTOCOL_VERSION,
  createMessage,
  validateMessage,
} from "./agent-protocol";

// ============================================================
// Outbound: Send messages to other agents
// ============================================================

export interface SendResult {
  success: boolean;
  message_id: string;
  error?: string;
  response?: AgentMessage;
}

/**
 * Send a message to another agent's endpoint.
 */
export async function sendAgentMessage<T>(
  message: AgentMessage<T>
): Promise<SendResult> {
  const endpoint = message.to.endpoint;

  if (!endpoint) {
    return {
      success: false,
      message_id: message.message_id,
      error: "No endpoint specified for recipient agent.",
    };
  }

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Agent-Protocol": PROTOCOL_VERSION,
        "X-Agent-Message-Id": message.message_id,
      },
      body: JSON.stringify(message),
    });

    if (!response.ok) {
      return {
        success: false,
        message_id: message.message_id,
        error: `Agent endpoint returned ${response.status}: ${response.statusText}`,
      };
    }

    const body = await response.json().catch(() => null);
    return {
      success: true,
      message_id: message.message_id,
      response: body,
    };
  } catch (error) {
    return {
      success: false,
      message_id: message.message_id,
      error: `Failed to reach agent: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  }
}

// ============================================================
// Message Factories: Create specific message types
// ============================================================

/**
 * Send a sponsorship inquiry to a brand agent.
 */
export function createInquiry(
  to: { agent_id: string; endpoint: string },
  inquiry: InquiryPayload,
  threadId?: string
): AgentMessage<InquiryPayload> {
  return createMessage("inquiry", to, inquiry, {
    thread_id: threadId,
    requires_human_approval: false, // Inquiries can be auto-sent
  });
}

/**
 * Respond to a brand's proposal with a counter-offer.
 */
export function createCounterProposal(
  to: { agent_id: string; endpoint: string },
  counter: CounterProposalPayload,
  originalMessage: AgentMessage
): AgentMessage<CounterProposalPayload> {
  return createMessage("counter_proposal", to, counter, {
    thread_id: originalMessage.thread_id,
    in_reply_to: originalMessage.message_id,
    requires_human_approval: true, // Counter-proposals always need approval
  });
}

/**
 * Accept a proposal or counter-proposal.
 */
export function createAcceptance(
  to: { agent_id: string; endpoint: string },
  originalMessage: AgentMessage,
  message: string = "We accept the proposed terms."
): AgentMessage<{ message: string; accepted_terms: unknown }> {
  return createMessage(
    "accept",
    to,
    { message, accepted_terms: originalMessage.payload },
    {
      thread_id: originalMessage.thread_id,
      in_reply_to: originalMessage.message_id,
      requires_human_approval: true, // Acceptance always needs approval
    }
  );
}

/**
 * Reject a proposal with reasoning.
 */
export function createRejection(
  to: { agent_id: string; endpoint: string },
  originalMessage: AgentMessage,
  reason: string
): AgentMessage<{ reason: string }> {
  return createMessage(
    "reject",
    to,
    { reason },
    {
      thread_id: originalMessage.thread_id,
      in_reply_to: originalMessage.message_id,
      requires_human_approval: false,
    }
  );
}

/**
 * Share rate card with a requesting agent.
 */
export function createRateResponse(
  to: { agent_id: string; endpoint: string },
  rates: RateResponsePayload,
  originalMessage: AgentMessage
): AgentMessage<RateResponsePayload> {
  return createMessage("rate_response", to, rates, {
    thread_id: originalMessage.thread_id,
    in_reply_to: originalMessage.message_id,
    requires_human_approval: false, // Rate cards are pre-approved data
  });
}

/**
 * Hand off conversation to human.
 */
export function createHandoff(
  to: { agent_id: string; endpoint: string },
  handoff: HandoffPayload,
  threadId: string
): AgentMessage<HandoffPayload> {
  return createMessage("handoff", to, handoff, {
    thread_id: threadId,
    requires_human_approval: false,
  });
}

// ============================================================
// Inbound: Process received messages
// ============================================================

export interface ProcessedMessage {
  /** The validated message */
  message: AgentMessage;
  /** Suggested action for the creator */
  suggested_action: SuggestedAction;
  /** Priority level */
  priority: "high" | "medium" | "low";
  /** Human-readable summary */
  summary: string;
}

export type SuggestedAction =
  | { type: "review_proposal"; proposal: ProposalPayload }
  | { type: "review_counter"; counter: CounterProposalPayload }
  | { type: "respond_to_inquiry"; inquiry: InquiryPayload }
  | { type: "share_rate_card" }
  | { type: "share_media_kit" }
  | { type: "acknowledge"; message: string }
  | { type: "no_action" }
  ;

/**
 * Process an inbound agent message and determine suggested action.
 */
export function processInboundMessage(raw: unknown): ProcessedMessage | { error: string } {
  const validation = validateMessage(raw);
  if (!validation.valid) {
    return { error: `Invalid message: ${validation.errors.join(", ")}` };
  }

  const message = raw as AgentMessage;

  switch (message.type) {
    case "proposal":
      return {
        message,
        suggested_action: {
          type: "review_proposal",
          proposal: message.payload as ProposalPayload,
        },
        priority: "high",
        summary: `${message.from.name} sent a sponsorship proposal for $${(message.payload as ProposalPayload).proposed_rate}`,
      };

    case "counter_proposal":
      return {
        message,
        suggested_action: {
          type: "review_counter",
          counter: message.payload as CounterProposalPayload,
        },
        priority: "high",
        summary: `${message.from.name} counter-offered at $${(message.payload as CounterProposalPayload).counter_rate}`,
      };

    case "inquiry":
      return {
        message,
        suggested_action: {
          type: "respond_to_inquiry",
          inquiry: message.payload as InquiryPayload,
        },
        priority: "medium",
        summary: `${message.from.name} is inquiring: ${(message.payload as InquiryPayload).subject}`,
      };

    case "rate_request":
      return {
        message,
        suggested_action: { type: "share_rate_card" },
        priority: "medium",
        summary: `${message.from.name} is requesting your rate card`,
      };

    case "media_kit_request":
      return {
        message,
        suggested_action: { type: "share_media_kit" },
        priority: "medium",
        summary: `${message.from.name} is requesting your media kit`,
      };

    case "accept":
      return {
        message,
        suggested_action: { type: "acknowledge", message: "Deal accepted!" },
        priority: "high",
        summary: `${message.from.name} accepted your proposal!`,
      };

    case "reject":
      return {
        message,
        suggested_action: { type: "acknowledge", message: "Proposal rejected." },
        priority: "low",
        summary: `${message.from.name} declined: ${(message.payload as { reason: string }).reason}`,
      };

    case "status_update":
      return {
        message,
        suggested_action: { type: "no_action" },
        priority: "low",
        summary: `${message.from.name}: ${(message.payload as { message: string }).message}`,
      };

    default:
      return {
        message,
        suggested_action: { type: "no_action" },
        priority: "low",
        summary: `Message from ${message.from.name}: ${message.type}`,
      };
  }
}
