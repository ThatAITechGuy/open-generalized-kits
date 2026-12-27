"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Youtube, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { trpc } from "@/lib/trpc";

export function ConnectChannel({ onConnected }: { onConnected?: () => void }) {
  const [input, setInput] = useState("");
  const [open, setOpen] = useState(false);

  const connectMutation = trpc.channels.connect.useMutation({
    onSuccess: () => {
      setOpen(false);
      setInput("");
      onConnected?.();
    },
  });

  const handleConnect = () => {
    if (!input.trim()) return;
    connectMutation.mutate({ input: input.trim() });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" />}>
        Connect
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Connect Your YouTube Channel</DialogTitle>
          <DialogDescription>
            Enter your YouTube channel URL, @handle, or channel name. We'll
            fetch your public channel data to start finding brand matches.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <div className="space-y-2">
            <Input
              placeholder="@yourchannel or youtube.com/@yourchannel"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleConnect()}
              disabled={connectMutation.isPending}
            />
            <p className="text-xs text-muted-foreground">
              Supports: @handle, channel URL, channel name, or channel ID
            </p>
          </div>

          {connectMutation.isError && (
            <div className="flex items-center gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {connectMutation.error.message}
            </div>
          )}

          <Button
            onClick={handleConnect}
            disabled={!input.trim() || connectMutation.isPending}
            className="w-full"
          >
            {connectMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Finding channel...
              </>
            ) : (
              <>
                <Youtube className="mr-2 h-4 w-4" />
                Connect Channel
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ChannelCard({
  channel,
  onSync,
  onAnalyze,
  isSyncing,
  isAnalyzing,
}: {
  channel: {
    title: string;
    subscriber_count: number;
    video_count: number;
    view_count: number;
    thumbnail_url: string | null;
    custom_url: string | null;
    last_synced_at: string | null;
  };
  onSync?: () => void;
  onAnalyze?: () => void;
  isSyncing?: boolean;
  isAnalyzing?: boolean;
}) {
  const formatCount = (n: number) => {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
    return n.toString();
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-4">
          {channel.thumbnail_url && (
            <img
              src={channel.thumbnail_url}
              alt={channel.title}
              className="h-14 w-14 rounded-full"
            />
          )}
          <div className="flex-1">
            <CardTitle className="text-lg">{channel.title}</CardTitle>
            <CardDescription>
              {channel.custom_url && `youtube.com/${channel.custom_url}`}
            </CardDescription>
          </div>
          <CheckCircle2 className="h-5 w-5 text-emerald-500" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <p className="text-2xl font-bold">
              {formatCount(channel.subscriber_count)}
            </p>
            <p className="text-xs text-muted-foreground">Subscribers</p>
          </div>
          <div>
            <p className="text-2xl font-bold">
              {formatCount(channel.view_count)}
            </p>
            <p className="text-xs text-muted-foreground">Total Views</p>
          </div>
          <div>
            <p className="text-2xl font-bold">{channel.video_count}</p>
            <p className="text-xs text-muted-foreground">Videos</p>
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={onSync}
            disabled={isSyncing}
            className="flex-1"
          >
            {isSyncing ? (
              <>
                <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                Syncing...
              </>
            ) : (
              "Sync Videos"
            )}
          </Button>
          <Button
            size="sm"
            onClick={onAnalyze}
            disabled={isAnalyzing}
            className="flex-1"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                Analyzing...
              </>
            ) : (
              "Analyze Content"
            )}
          </Button>
        </div>

        {channel.last_synced_at && (
          <p className="mt-3 text-xs text-muted-foreground">
            Last synced:{" "}
            {new Date(channel.last_synced_at).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
