"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Inbox,
  MessageSquare,
  ArrowLeft,
  Send,
  CheckCircle,
  XCircle,
  ArrowRightLeft,
  UserCheck,
  Clock,
  AlertCircle,
  Bot,
} from "lucide-react";
import { trpc } from "@/lib/trpc";

type Conversation = {
  id: string;
  thread_id: string;
  remote_agent_id: string;
  remote_agent_name: string;
  remote_agent_type: string;
  subject: string | null;
  status: string;
  message_count: number;
  last_message_at: string | null;
  created_at: string;
};

type Message = {
  id: string;
  message_id: string;
  thread_id: string;
  direction: string;
  message_type: string;
  from_agent_id: string;
  from_agent_name: string;
  to_agent_id: string;
  payload: Record<string, unknown>;
  status: string;
  priority: string;
  summary: string | null;
  created_at: string;
};

function PriorityBadge({ priority }: { priority: string }) {
  switch (priority) {
    case "high":
      return <Badge className="bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300">High</Badge>;
    case "medium":
      return <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">Medium</Badge>;
    case "low":
      return <Badge variant="secondary">Low</Badge>;
    default:
      return <Badge variant="outline">{priority}</Badge>;
  }
}

function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case "pending":
      return <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">Pending</Badge>;
    case "approved":
      return <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">Approved</Badge>;
    case "sent":
      return <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300">Sent</Badge>;
    case "read":
      return <Badge variant="secondary">Read</Badge>;
    case "failed":
      return <Badge className="bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300">Failed</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
}

function TypeBadge({ type }: { type: string }) {
  const labels: Record<string, string> = {
    proposal: "Proposal",
    counter_proposal: "Counter",
    inquiry: "Inquiry",
    rate_request: "Rate Request",
    rate_response: "Rate Card",
    media_kit_request: "Media Kit",
    accept: "Accepted",
    reject: "Rejected",
    handoff: "Handoff",
    message: "Message",
    status_update: "Update",
  };
  return <Badge variant="outline">{labels[type] || type}</Badge>;
}

function formatTime(dateStr: string) {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

function formatPayload(payload: Record<string, unknown>, type: string): string {
  if (type === "proposal") {
    const rate = payload.proposed_rate;
    const intType = payload.integration_type;
    return rate ? `$${rate} ${intType || "sponsorship"} proposal` : "Sponsorship proposal";
  }
  if (type === "counter_proposal") {
    const rate = payload.counter_rate;
    return rate ? `Counter-offer at $${rate}` : "Counter-proposal";
  }
  if (type === "accept") return "Terms accepted";
  if (type === "reject") return payload.reason as string || "Declined";
  if (type === "inquiry") return payload.subject as string || "General inquiry";
  if (payload.message) return payload.message as string;
  return JSON.stringify(payload).slice(0, 120);
}

// ─── Inbox Stats ─────────────────────────────────────────────────
function InboxStats() {
  const stats = trpc.agent.getInboxStats.useQuery();
  const s = stats.data;

  return (
    <div className="grid grid-cols-4 gap-3">
      <Card>
        <CardContent className="flex items-center gap-3 py-3">
          <Inbox className="h-5 w-5 text-indigo-500" />
          <div>
            <p className="text-2xl font-bold">{s?.total ?? "—"}</p>
            <p className="text-xs text-muted-foreground">Total Pending</p>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="flex items-center gap-3 py-3">
          <AlertCircle className="h-5 w-5 text-red-500" />
          <div>
            <p className="text-2xl font-bold">{s?.high ?? "—"}</p>
            <p className="text-xs text-muted-foreground">High Priority</p>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="flex items-center gap-3 py-3">
          <Clock className="h-5 w-5 text-amber-500" />
          <div>
            <p className="text-2xl font-bold">{s?.medium ?? "—"}</p>
            <p className="text-xs text-muted-foreground">Medium</p>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="flex items-center gap-3 py-3">
          <MessageSquare className="h-5 w-5 text-zinc-400" />
          <div>
            <p className="text-2xl font-bold">{s?.low ?? "—"}</p>
            <p className="text-xs text-muted-foreground">Low</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Payload Details ─────────────────────────────────────────────
function PayloadDetails({ payload }: { payload: Record<string, unknown> }) {
  const fields: { label: string; value: string }[] = [];
  if (payload.proposed_rate) fields.push({ label: "Rate", value: `$${String(payload.proposed_rate)}` });
  if (payload.counter_rate) fields.push({ label: "Counter Rate", value: `$${String(payload.counter_rate)}` });
  if (payload.integration_type) fields.push({ label: "Type", value: String(payload.integration_type) });
  if (payload.brand_name) fields.push({ label: "Brand", value: String(payload.brand_name) });
  if (payload.deliverables) fields.push({ label: "Deliverables", value: JSON.stringify(payload.deliverables) });

  if (fields.length === 0) return null;

  return (
    <div className="mt-2 rounded border border-zinc-200 p-2 text-xs dark:border-zinc-700">
      {fields.map((f) => (
        <p key={f.label}>{f.label}: <strong>{f.value}</strong></p>
      ))}
    </div>
  );
}

// ─── Message Bubble ──────────────────────────────────────────────
function MessageBubble({ msg, onRespond }: {
  msg: Message;
  onRespond?: (messageId: string, type: string) => void;
}) {
  const isInbound = msg.direction === "inbound";

  return (
    <div className={`flex ${isInbound ? "justify-start" : "justify-end"}`}>
      <div className={`max-w-[75%] space-y-2 rounded-lg px-4 py-3 ${
        isInbound
          ? "bg-zinc-100 dark:bg-zinc-800"
          : "bg-indigo-600 text-white"
      }`}>
        <div className="flex items-center gap-2 text-xs opacity-75">
          <Bot className="h-3 w-3" />
          <span className="font-medium">{msg.from_agent_name}</span>
          <TypeBadge type={msg.message_type} />
          <span>{formatTime(msg.created_at)}</span>
        </div>
        <p className={`text-sm ${isInbound ? "" : "text-indigo-50"}`}>
          {msg.summary || formatPayload(msg.payload, msg.message_type)}
        </p>

        {/* Payload details for proposals */}
        {isInbound && (msg.message_type === "proposal" || msg.message_type === "counter_proposal") && (
          <PayloadDetails payload={msg.payload} />
        )}

        {/* Action buttons for pending inbound messages */}
        {isInbound && msg.status === "pending" && onRespond && (
          <div className="flex gap-1 pt-1">
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs"
              onClick={() => onRespond(msg.id, "accept")}
            >
              <CheckCircle className="mr-1 h-3 w-3 text-emerald-600" />
              Accept
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs"
              onClick={() => onRespond(msg.id, "counter")}
            >
              <ArrowRightLeft className="mr-1 h-3 w-3 text-amber-600" />
              Counter
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs"
              onClick={() => onRespond(msg.id, "reject")}
            >
              <XCircle className="mr-1 h-3 w-3 text-red-500" />
              Decline
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs"
              onClick={() => onRespond(msg.id, "handoff")}
            >
              <UserCheck className="mr-1 h-3 w-3 text-blue-500" />
              Handoff
            </Button>
          </div>
        )}

        {/* Status indicator for outbound */}
        {!isInbound && (
          <div className="flex justify-end">
            <StatusBadge status={msg.status} />
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Thread View ─────────────────────────────────────────────────
function ThreadView({
  conversation,
  onBack,
}: {
  conversation: Conversation;
  onBack: () => void;
}) {
  const [replyText, setReplyText] = useState("");
  const utils = trpc.useUtils();

  const messagesQuery = trpc.agent.getThreadMessages.useQuery({
    threadId: conversation.thread_id,
  });

  const respondMutation = trpc.agent.respondToMessage.useMutation({
    onSuccess: () => {
      utils.agent.getThreadMessages.invalidate({ threadId: conversation.thread_id });
      utils.agent.getInboxStats.invalidate();
      utils.agent.getConversations.invalidate();
    },
  });

  const messages = (messagesQuery.data ?? []) as Message[];

  function handleRespond(messageId: string, responseType: string) {
    const payload: Record<string, unknown> = {};
    if (responseType === "counter") {
      const rate = prompt("Enter your counter rate ($):");
      if (!rate) return;
      payload.counter_rate = Number(rate);
      payload.message = `Counter-offering at $${rate}`;
    }
    if (responseType === "reject") {
      payload.reason = prompt("Reason for declining (optional):") || "Not a fit at this time.";
    }

    respondMutation.mutate({
      messageId,
      responseType: responseType as "accept" | "reject" | "counter" | "rate_card" | "handoff" | "message",
      payload: Object.keys(payload).length > 0 ? payload : undefined,
    });
  }

  function handleSendReply() {
    if (!replyText.trim()) return;
    // Find the last inbound message to reply to
    const lastInbound = [...messages].reverse().find((m) => m.direction === "inbound");
    if (!lastInbound) return;

    respondMutation.mutate(
      {
        messageId: lastInbound.id,
        responseType: "message",
        payload: { message: replyText },
      },
      {
        onSuccess: () => setReplyText(""),
      }
    );
  }

  return (
    <div className="flex h-full flex-col">
      {/* Thread header */}
      <div className="flex items-center gap-3 border-b pb-4">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <Bot className="h-4 w-4 text-indigo-500" />
            <h2 className="font-semibold">{conversation.remote_agent_name}</h2>
            <Badge variant="outline">{conversation.remote_agent_type}</Badge>
            <Badge variant={conversation.status === "active" ? "default" : "secondary"}>
              {conversation.status}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">{conversation.subject}</p>
        </div>
        <span className="text-xs text-muted-foreground">
          {conversation.message_count} messages
        </span>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-4 overflow-y-auto py-4">
        {messagesQuery.isLoading ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            Loading messages...
          </div>
        ) : messages.length === 0 ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            No messages in this thread.
          </div>
        ) : (
          messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              msg={msg}
              onRespond={handleRespond}
            />
          ))
        )}

        {respondMutation.isPending && (
          <div className="flex justify-center py-2">
            <span className="text-sm text-muted-foreground">Sending response...</span>
          </div>
        )}
      </div>

      {/* Reply input */}
      <div className="flex gap-2 border-t pt-4">
        <Input
          placeholder="Type a message..."
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSendReply()}
        />
        <Button onClick={handleSendReply} disabled={!replyText.trim() || respondMutation.isPending}>
          <Send className="mr-2 h-4 w-4" />
          Send
        </Button>
      </div>
    </div>
  );
}

// ─── Main Messages Page ──────────────────────────────────────────
export default function MessagesPage() {
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);

  const conversationsQuery = trpc.agent.getConversations.useQuery();
  const inboxQuery = trpc.agent.getInbox.useQuery();

  const conversations = (conversationsQuery.data ?? []) as Conversation[];
  const pendingMessages = (inboxQuery.data ?? []) as Message[];

  if (selectedConversation) {
    return (
      <div className="space-y-6">
        <ThreadView
          conversation={selectedConversation}
          onBack={() => setSelectedConversation(null)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Agent Messages</h1>
        <p className="text-muted-foreground">
          Manage inbound brand agent communications and negotiations.
        </p>
      </div>

      {/* Stats */}
      <InboxStats />

      {/* Pending Messages (Inbox) */}
      {pendingMessages.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Inbox className="h-4 w-4" />
              Pending Review ({pendingMessages.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingMessages.map((msg) => (
              <div
                key={msg.id}
                className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50"
                onClick={() => {
                  const conv = conversations.find(
                    (c) => c.thread_id === msg.thread_id
                  );
                  if (conv) setSelectedConversation(conv);
                }}
              >
                <Bot className="h-5 w-5 text-indigo-500" />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{msg.from_agent_name}</span>
                    <TypeBadge type={msg.message_type} />
                    <PriorityBadge priority={msg.priority} />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {msg.summary || formatPayload(msg.payload, msg.message_type)}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground">
                  {formatTime(msg.created_at)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Conversations */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <MessageSquare className="h-4 w-4" />
            Conversations ({conversations.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {conversationsQuery.isLoading ? (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              Loading conversations...
            </div>
          ) : conversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-muted">
                <Bot className="h-7 w-7 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-medium">No conversations yet</h3>
              <p className="mt-1 max-w-md text-sm text-muted-foreground">
                When brand agents send proposals or inquiries, they&apos;ll appear here
                for your review.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {conversations.map((conv) => (
                <div
                  key={conv.id}
                  className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50"
                  onClick={() => setSelectedConversation(conv)}
                >
                  <Bot className="h-5 w-5 text-indigo-500" />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{conv.remote_agent_name}</span>
                      <Badge variant="outline">{conv.remote_agent_type}</Badge>
                      <Badge
                        variant={conv.status === "active" ? "default" : "secondary"}
                      >
                        {conv.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {conv.subject || `Thread ${conv.thread_id.slice(0, 8)}...`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">
                      {conv.last_message_at ? formatTime(conv.last_message_at) : "—"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {conv.message_count} msgs
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
