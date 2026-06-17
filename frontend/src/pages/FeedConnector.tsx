// Phase 8 — Listing Feed Connector
import React, { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import Layout from "@/components/Layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/contexts/AuthContext";
import { Plug, Plus, Loader2, ChevronRight, Eye, AlertCircle, Webhook, Upload, Globe } from "lucide-react";
import { FeedDialog } from "@/components/feed/FeedDialog";
import { FeedCard } from "@/components/feed/FeedCard";

// ── Main page ──────────────────────────────────────────────────────────────────
export default function FeedConnector() {
  const { toast } = useToast();
  const { t } = useTranslation();
  const [feeds, setFeeds] = useState<any[]>([]);
  const [recentLog, setRecentLog] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDialog, setShowDialog] = useState(false);
  const [editFeed, setEditFeed] = useState<any | null>(null);
  const [syncing, setSyncing] = useState<string | null>(null);
  const [activeLogFeed, setActiveLogFeed] = useState<string | null>(null);
  const [feedLog, setFeedLog] = useState<any[]>([]);

  const baseUrl = import.meta.env.REACT_APP_BACKEND_URL || window.location.origin;

  const fetchAll = async () => {
    try {
      const [feedsRes, logRes] = await Promise.all([
        api.get("/api/feeds"),
        api.get("/api/feeds/log/recent?limit=30"),
      ]);
      setFeeds(feedsRes.data.feeds || []);
      setRecentLog(logRes.data.entries || []);
    } catch {
      toast({ title: "Failed to load feeds", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  const handleDelete = async (feedId: string) => {
    if (!confirm("Delete this feed connector? This cannot be undone.")) return;
    try {
      await api.delete(`/api/feeds/${feedId}`);
      toast({ title: "Feed deleted" });
      fetchAll();
    } catch {
      toast({ title: "Delete failed", variant: "destructive" });
    }
  };

  const handlePull = async (feedId: string) => {
    setSyncing(feedId);
    try {
      const r = await api.post(`/api/feeds/${feedId}/pull`);
      toast({ title: "API pull complete", description: `Created: ${r.data.stats.created}, Updated: ${r.data.stats.updated}` });
      fetchAll();
    } catch (err: any) {
      toast({ title: "Pull failed", description: err?.response?.data?.detail || "Error", variant: "destructive" });
    } finally { setSyncing(null); }
  };

  const handleUpload = async (feedId: string, file: File) => {
    setSyncing(feedId);
    const form = new FormData();
    form.append("file", file);
    try {
      const r = await api.post(`/api/feeds/${feedId}/upload`, form, { headers: { "Content-Type": "multipart/form-data" } });
      toast({ title: "Upload sync complete", description: `Created: ${r.data.stats.created}, Updated: ${r.data.stats.updated}` });
      fetchAll();
    } catch (err: any) {
      toast({ title: "Upload failed", description: err?.response?.data?.detail || "Error", variant: "destructive" });
    } finally { setSyncing(null); }
  };

  const viewFeedLog = async (feedId: string) => {
    if (activeLogFeed === feedId) { setActiveLogFeed(null); return; }
    setActiveLogFeed(feedId);
    try {
      const r = await api.get(`/api/feeds/${feedId}/log?limit=20`);
      setFeedLog(r.data.entries || []);
    } catch { toast({ title: "Failed to load log", variant: "destructive" }); }
  };

  if (loading) {
    return (
      <Layout title={t("nav.feed_connector")}>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout title="Feed Connector">
      <div className="space-y-6 max-w-6xl mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-muted-foreground text-sm">Connect property listing sources globally — webhook, upload, or API pull.</p>
          </div>
          <Button onClick={() => { setEditFeed(null); setShowDialog(true); }} className="bg-accent hover:bg-accent/90 text-white" data-testid="new-feed-btn">
            <Plus className="w-4 h-4 mr-2" /> New Feed
          </Button>
        </div>

        {/* Feeds grid */}
        {feeds.length === 0 ? (
          <Card className="p-16 text-center">
            <Plug className="w-10 h-10 text-muted-foreground mx-auto mb-4" />
            <h3 className="font-semibold text-lg mb-2">No feeds configured</h3>
            <p className="text-muted-foreground text-sm mb-6">Connect a property listing source to start syncing data automatically.</p>
            <Button onClick={() => { setEditFeed(null); setShowDialog(true); }} className="bg-accent hover:bg-accent/90 text-white">
              <Plus className="w-4 h-4 mr-2" /> Create First Feed
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
            {feeds.map(feed => (
              <div key={feed.feed_id}>
                <FeedCard
                  feed={feed}
                  baseUrl={baseUrl}
                  onEdit={() => { setEditFeed(feed); setShowDialog(true); }}
                  onDelete={() => handleDelete(feed.feed_id)}
                  onSync={() => handlePull(feed.feed_id)}
                  onUpload={file => handleUpload(feed.feed_id, file)}
                  syncing={syncing === feed.feed_id}
                />
                <button
                  onClick={() => viewFeedLog(feed.feed_id)}
                  className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 mt-2 ml-1 transition-colors"
                  data-testid={`view-log-${feed.feed_id}`}
                >
                  <Eye className="w-3 h-3" />
                  {activeLogFeed === feed.feed_id ? "Hide sync log" : "View sync log"}
                </button>
                {activeLogFeed === feed.feed_id && (
                  <div className="mt-2 rounded-lg border border-border overflow-hidden">
                    <SyncLogTable entries={feedLog} />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Recent activity log */}
        {recentLog.length > 0 && (
          <div className="space-y-3">
            <h2 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground">Recent Sync Activity</h2>
            <Card className="overflow-hidden">
              <SyncLogTable entries={recentLog} showFeedName />
            </Card>
          </div>
        )}
      </div>

      {/* Create / Edit dialog */}
      {showDialog && (
        <FeedDialog
          feed={editFeed}
          onClose={() => { setShowDialog(false); setEditFeed(null); }}
          onSaved={() => { setShowDialog(false); setEditFeed(null); fetchAll(); }}
        />
      )}
    </Layout>
  );
}

// ── Sync log table ──────────────────────────────────────────────────────────────
function SyncLogTable({ entries, showFeedName = false }: { entries: any[]; showFeedName?: boolean }) {
  if (entries.length === 0) {
    return <div className="py-8 text-center text-sm text-muted-foreground">No sync history yet.</div>;
  }

  const methodIcon = (m: string) => {
    if (m === "webhook") return <Webhook className="w-3.5 h-3.5" />;
    if (m === "upload") return <Upload className="w-3.5 h-3.5" />;
    return <Globe className="w-3.5 h-3.5" />;
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-border bg-muted/30">
            <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Time</th>
            {showFeedName && <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Feed</th>}
            <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">Method</th>
            <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Recv</th>
            <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">New</th>
            <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Updated</th>
            <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Skip</th>
            <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Errors</th>
            <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">Matched</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(e => (
            <tr key={e.log_id} className="border-b border-border/50 hover:bg-muted/20 transition-colors" data-testid="sync-log-row">
              <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">
                {new Date(e.started_at).toLocaleString()}
              </td>
              {showFeedName && <td className="px-4 py-2.5 font-medium">{e.feed_name}</td>}
              <td className="px-4 py-2.5">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  {methodIcon(e.method)}
                  <span className="capitalize">{e.method?.replace("_", " ")}</span>
                </span>
              </td>
              <td className="px-4 py-2.5 text-right tabular-nums">{e.stats?.received ?? 0}</td>
              <td className="px-4 py-2.5 text-right tabular-nums text-emerald-600 dark:text-emerald-400 font-medium">{e.stats?.created ?? 0}</td>
              <td className="px-4 py-2.5 text-right tabular-nums text-blue-600 dark:text-blue-400">{e.stats?.updated ?? 0}</td>
              <td className="px-4 py-2.5 text-right tabular-nums text-amber-600 dark:text-amber-400">{e.stats?.skipped ?? 0}</td>
              <td className="px-4 py-2.5 text-right tabular-nums text-red-600 dark:text-red-400">{e.stats?.errors ?? 0}</td>
              <td className="px-4 py-2.5 text-right tabular-nums text-purple-600 dark:text-purple-400">{e.stats?.matched ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
