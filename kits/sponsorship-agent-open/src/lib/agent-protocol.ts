/**
 * SponsorAgent Inter-Agent Communication Protocol (IACP) v1
 *
 * An open protocol for creator-side and brand-side AI agents to discover
 * each other, negotiate sponsorship deals, and exchange structured data.
 *
 * Design principles:
 * 1. Human-in-the-loop: All binding actions require human approval
 * 2. Verifiable identity: Agents must prove who they represent
 * 3. Structured negotiation: Standard message types for deal flow
 * 4. Async-first: Agents don't need to be online simultaneously
 * 5. Extensible: Capability-based feature negotiation
 */

// ============================================================
// Protocol Version
// ============================================================

export const PROTOCOL_VERSION = "sponsor-agent/v1";

// ============================================================
// Agent Identity
// ============================================================

export type AgentType = "creator" | "brand" | "platform";

export interface AgentIdentity {
  /** Unique agent ID (UUID) */
  agent_id: string;
  /** Type of agent */
  type: AgentType;
  /** Display name (creator name or brand name) */
  name: string;
  /** Agent platform/provider (e.g., "sponsoragent", "agentio", "retrograde") */
  platform: string;
  /** Webhook URL for receiving messages */
  endpoint: string;
  /** Public key for message verification (Ed25519) */
  public_key?: string;
  /** Whether identity has been verified */
  verified: boolean;
  /** Agent capabilities */
  capabilities: AgentCapability[];
  /** Metadata about the entity the agent represents */
  metadata: CreatorMetadata | BrandMetadata;
}

export interface CreatorMetadata {
  type: "creator";
  youtube_channel_id?: string;
  subscriber_count?: number;
  niche?: string;
  avg_views?: number;
  content_categories?: string[];
}

export interface BrandMetadata {
  type: "brand";
  company_name: string;
  industry?: string;
  website?: string;
  budget_tier?: string;
  target_niches?: string[];
  target_creator_size?: { min: number; max: number };
}

// ============================================================
// Agent Capabilities
// ============================================================

export type AgentCapability =
  | "negotiate"        // Can negotiate deal terms
  | "propose"          // Can initiate proposals
  | "counter"          // Can make counter-offers
  | "schedule"         // Can schedule content
  | "invoice"          // Can handle invoicing
  | "analytics"        // Can share analytics/reporting
  | "content_review"   // Can review content drafts
  | "auto_approve"     // Can auto-approve within parameters (requires human pre-approval of parameters)
  | "rate_card"        // Can share rate card
  | "media_kit"        // Can share media kit
  | "brief"            // Can share creative brief
  | "contract"         // Can exchange contracts
  ;

// ============================================================
// Message Types
// ============================================================

export type MessageType =
  | "discovery"          // Agent announces itself / requests info
  | "proposal"           // Initial sponsorship proposal
  | "counter_proposal"   // Counter-offer to a proposal
  | "accept"             // Accept a proposal/counter
  | "reject"             // Reject a proposal/counter
  | "inquiry"            // General inquiry about availability/interest
  | "rate_request"       // Request creator's rate card
  | "rate_response"      // Share rate card
  | "media_kit_request"  // Request creator's media kit
  | "media_kit_response" // Share media kit
  | "brief"              // Share creative brief
  | "status_update"      // Update on deal progress
  | "message"            // Free-form message
  | "capability_query"   // Ask what the other agent can do
  | "capability_response"// Respond with capabilities
  | "handoff"            // Hand conversation to human
  ;

// ============================================================
// Message Envelope
// ============================================================

export interface AgentMessage<T = unknown> {
  /** Protocol version */
  protocol: typeof PROTOCOL_VERSION;
  /** Unique message ID */
  message_id: string;
  /** References a previous message (for threading) */
  in_reply_to?: string;
  /** Conversation/deal thread ID */
  thread_id: string;
  /** Message type */
  type: MessageType;
  /** Sender identity */
  from: AgentIdentity;
  /** Recipient identity */
  to: {
    agent_id: string;
    endpoint?: string;
  };
  /** Message payload (type depends on message type) */
  payload: T;
  /** ISO 8601 timestamp */
  timestamp: string;
  /** Ed25519 signature of the message (optional, for verification) */
  signature?: string;
  /** Whether this requires human approval before the agent can respond */
  requires_human_approval: boolean;
}

// ============================================================
// Payload Types
// ============================================================

export interface ProposalPayload {
  /** What the brand is proposing */
  integration_type: "dedicated" | "integration" | "mention" | "shorts" | "live" | "other";
  /** Brief description of the campaign */
  campaign_description: string;
  /** Product/service being promoted */
  product: string;
  /** Proposed rate (USD) */
  proposed_rate: number;
  /** Why this creator is a good fit */
  fit_reasoning: string;
  /** Content requirements */
  requirements?: string[];
  /** Timeline */
  deadline?: string;
  /** Exclusivity terms */
  exclusivity?: {
    category: string;
    duration_days: number;
  };
  /** Usage rights */
  usage_rights?: {
    whitelisting: boolean;
    duration_days: number;
  };
}

export interface CounterProposalPayload {
  /** Original proposal message_id */
  original_proposal_id: string;
  /** Counter-proposed rate */
  counter_rate: number;
  /** What changed */
  changes: string[];
  /** Reasoning */
  reasoning: string;
  /** Modified terms */
  modified_terms?: Partial<ProposalPayload>;
}

export interface InquiryPayload {
  /** What they're asking about */
  subject: string;
  /** The inquiry message */
  message: string;
  /** Specific questions */
  questions?: string[];
}

export interface RateResponsePayload {
  rates: {
    dedicated_video: { low: number; mid: number; high: number };
    integration: { low: number; mid: number; high: number };
    mention: { low: number; mid: number; high: number };
  };
  whitelisting_addon_percent: number;
  exclusivity_addon_percent: number;
  notes?: string;
}

export interface StatusUpdatePayload {
  /** Current deal status */
  status: string;
  /** Description of the update */
  message: string;
  /** Next expected action */
  next_action?: string;
}

export interface HandoffPayload {
  /** Reason for handoff */
  reason: string;
  /** Human contact info (email) */
  contact_email?: string;
  /** Summary of conversation so far */
  conversation_summary: string;
}

export interface CapabilityResponsePayload {
  capabilities: AgentCapability[];
  supported_integration_types: string[];
  auto_approve_parameters?: {
    min_rate: number;
    max_rate: number;
    allowed_integration_types: string[];
    excluded_categories: string[];
  };
}

// ============================================================
// Message Validation
// ============================================================

export function validateMessage(msg: unknown): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  const m = msg as Record<string, unknown>;

  if (!m || typeof m !== "object") {
    return { valid: false, errors: ["Message must be an object"] };
  }

  if (m.protocol !== PROTOCOL_VERSION) {
    errors.push(`Unknown protocol version: ${m.protocol}. Expected: ${PROTOCOL_VERSION}`);
  }

  if (!m.message_id || typeof m.message_id !== "string") {
    errors.push("Missing or invalid message_id");
  }

  if (!m.thread_id || typeof m.thread_id !== "string") {
    errors.push("Missing or invalid thread_id");
  }

  const validTypes: MessageType[] = [
    "discovery", "proposal", "counter_proposal", "accept", "reject",
    "inquiry", "rate_request", "rate_response", "media_kit_request",
    "media_kit_response", "brief", "status_update", "message",
    "capability_query", "capability_response", "handoff",
  ];

  if (!validTypes.includes(m.type as MessageType)) {
    errors.push(`Invalid message type: ${m.type}`);
  }

  if (!m.from || typeof m.from !== "object") {
    errors.push("Missing sender identity (from)");
  }

  if (!m.to || typeof m.to !== "object") {
    errors.push("Missing recipient (to)");
  }

  if (!m.timestamp || typeof m.timestamp !== "string") {
    errors.push("Missing timestamp");
  }

  return { valid: errors.length === 0, errors };
}

// ============================================================
// Message Builder Helpers
// ============================================================

let _agentIdentity: AgentIdentity | null = null;

export function setAgentIdentity(identity: AgentIdentity) {
  _agentIdentity = identity;
}

export function getAgentIdentity(): AgentIdentity | null {
  return _agentIdentity;
}

export function createMessage<T>(
  type: MessageType,
  to: { agent_id: string; endpoint?: string },
  payload: T,
  options?: {
    thread_id?: string;
    in_reply_to?: string;
    requires_human_approval?: boolean;
  }
): AgentMessage<T> {
  if (!_agentIdentity) {
    throw new Error("Agent identity not set. Call setAgentIdentity() first.");
  }

  return {
    protocol: PROTOCOL_VERSION,
    message_id: crypto.randomUUID(),
    thread_id: options?.thread_id ?? crypto.randomUUID(),
    in_reply_to: options?.in_reply_to,
    type,
    from: _agentIdentity,
    to,
    payload,
    timestamp: new Date().toISOString(),
    requires_human_approval: options?.requires_human_approval ?? true,
  };
}
