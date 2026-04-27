import React, { useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Edit3, Trash2, Copy, CheckCircle2, Upload, RefreshCw, Loader2, Webhook, Globe } from "lucide-react";
import { PRESETS } from "@/lib/feed-constants";

// ── Helper: Copy to clipboard ──────────────────────────────────────────────────
function useCopied() {
  const [copied, setCopied] = useState("");
  const copy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(""), 2000);
  };
  return { copied, copy };
}

// ── Stat pill ──────────────────────────────────────────────────────────────────
function StatPill({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className={`flex flex-col items-center px-3 py-1.5 rounded-lg ${color}`}>
      <span className="text-xs font-bold tabular-nums">{value}</span>
      <span className="text-[10px] text-current opacity-70">{label}</span>
    </div>
  );
}

// ── Feed card ──────────────────────────────────────────────────────────────────
export function FeedCard({
  feed, baseUrl, onEdit, onDelete, onSync, onUpload, syncing,
}: {
  feed: any; baseUrl: string; onEdit: () => void; onDelete: () => void;
  onSync: () => void; onUpload: (file: File) => void; syncing: boolean;
}) {
  const { copied, copy } = useCopied();
  const fileRef = useRef<HTMLInputElement>(null);
  const webhookUrl = `${baseUrl}/api/feeds/webhook/${feed.feed_id}?secret=${feed.webhook_secret}`;
  const stats = feed.last_sync_stats;

  const methodIcon = feed.ingestion_method === "webhook" ? Webhook : feed.ingestion_method === "upload" ? Upload : Globe;
  const MethodIcon = methodIcon;

  return (
    <Card className="p-5 space-y-4 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${feed.enabled ? "bg-accent/10" : "bg-muted"}`}>
            <MethodIcon className={`w-4 h-4 ${feed.enabled ? "text-accent" : "text-muted-foreground"}`} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-semibold text-sm truncate" data-testid="feed-name">{feed.name}</h3>
              <Badge variant={feed.enabled ? "default" : "secondary"} className="text-[10px] px-1.5 h-4">
                {feed.enabled ? "Active" : "Paused"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {PRESETS.find(p => p.id === feed.preset)?.label || feed.preset} · {feed.field_mappings?.length || 0} mappings
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button onClick={onEdit} className="p-1.5 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors" title="Edit" data-testid="edit-feed-btn">
            <Edit3 className="w-3.5 h-3.5" />
          </button>
          <button onClick={onDelete} className="p-1.5 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors" title="Delete" data-testid="delete-feed-btn">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Webhook URL */}
      {feed.ingestion_method === "webhook" && (
        <div className="space-y-1">
          <p className="text-[10px] text-muted-foreground uppercase font-semibold tracking-wide">Webhook URL</p>
          <div className="flex items-center gap-2 bg-muted/50 rounded-md px-3 py-2">
            <code className="text-[11px] flex-1 truncate font-mono text-foreground/70">{webhookUrl}</code>
            <button onClick={() => copy(webhookUrl, feed.feed_id)} className="text-muted-foreground hover:text-foreground flex-shrink-0">
              {copied === feed.feed_id ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      )}

      {/* Last sync stats */}
      {stats && (
        <div className="flex gap-2 flex-wrap">
          <StatPill label="recv" value={stats.received} color="bg-muted text-foreground" />
          <StatPill label="new" value={stats.created} color="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" />
          <StatPill label="updated" value={stats.updated} color="bg-blue-500/10 text-blue-600 dark:text-blue-400" />
          <StatPill label="skip" value={stats.skipped} color="bg-amber-500/10 text-amber-600 dark:text-amber-400" />
          <StatPill label="errors" value={stats.errors} color="bg-red-500/10 text-red-600 dark:text-red-400" />
          {stats.matched > 0 && <StatPill label="matched" value={stats.matched} color="bg-purple-500/10 text-purple-600 dark:text-purple-400" />}
        </div>
      )}

      {feed.last_sync && (
        <p className="text-[11px] text-muted-foreground">
          Last sync: {new Date(feed.last_sync).toLocaleString()}
        </p>
      )}

      {/* Actions */}
      <div className="flex gap-2 pt-1 border-t border-border/50">
        {feed.ingestion_method === "upload" && (
          <>
            <input ref={fileRef} type="file" accept=".json,.csv" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) { onUpload(f); e.target.value = ""; } }} />
            <Button size="sm" variant="outline" onClick={() => fileRef.current?.click()} disabled={syncing} className="flex-1" data-testid="upload-btn">
              <Upload className="w-3.5 h-3.5 mr-1.5" /> Upload File
            </Button>
          </>
        )}
        {feed.ingestion_method === "api_pull" && (
          <Button size="sm" variant="outline" onClick={onSync} disabled={syncing} className="flex-1" data-testid="pull-btn">
            {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <RefreshCw className="w-3.5 h-3.5 mr-1.5" />}
            Pull Now
          </Button>
        )}
        {feed.ingestion_method === "webhook" && (
          <p className="text-xs text-muted-foreground py-1">Webhook receives data automatically.</p>
        )}
      </div>

      <input type="hidden" />
    </Card>
  );
}
