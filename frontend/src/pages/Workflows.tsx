// Automated Follow-up Workflow Engine — Phase 5
import React, { useEffect, useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Timer, Play, Plus, Trash2, ChevronDown, ChevronUp, CheckCircle, XCircle, AlertTriangle, Save, Zap, RefreshCw } from "lucide-react";
import Layout from "@/components/Layout";
import { useAuth, api } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

const CHANNEL_LABELS: Record<string, string> = { sms: "SMS", whatsapp: "WhatsApp", email: "Email" };
const SMS_TEMPLATES = [
  { id: "followup", name: "Follow-up", body: "Hi {lead_name}, this is {agent_name} from {company}. Just following up on your property enquiry. Are you available for a quick call? 🏠" },
  { id: "viewing", name: "Viewing Confirmation", body: "Hi {lead_name}, your viewing at {property_address} is confirmed. Looking forward to seeing you! — {agent_name}, {company}" },
  { id: "new_listing", name: "New Listing Alert", body: "Hi {lead_name}, we just listed a property matching your criteria! Reach out to {agent_name} at {company} to arrange a viewing 🔑" },
];
const WA_TEMPLATES = [
  { id: "welcome", name: "Welcome Message", body: "Welcome to {company}, {lead_name}! 👋 I'm {agent_name}, your dedicated property consultant. Ready to find your perfect home? 🏡" },
  { id: "followup", name: "Follow-up Check-in", body: "Hi {lead_name}, {agent_name} from {company} here 👋 Just checking in on your property search. Any questions I can help with? 🏠" },
];

const EMAIL_TEMPLATES = [
  { id: "followup", name: "Follow-up", body: "Hi {lead_name},\n\nThis is {agent_name} from {company}. I'm following up on your recent property enquiry.", subject: "Following up on your property enquiry" },
  { id: "viewing", name: "Viewing Confirmation", body: "Hi {lead_name},\n\nGreat news! Your property viewing at {property_address} is confirmed.", subject: "Your Property Viewing is Confirmed" },
  { id: "new_listing", name: "New Listing Alert", body: "Hi {lead_name},\n\nWe've just listed a new property that matches your search criteria. I'd love to arrange a viewing.", subject: "New property matching your search!" },
];

function statusBadge(s: string) {
  if (s === "sent") return <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 font-medium"><CheckCircle className="w-3 h-3" />Sent</span>;
  if (s === "error") return <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 font-medium"><XCircle className="w-3 h-3" />Error</span>;
  return <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 font-medium"><AlertTriangle className="w-3 h-3" />Skipped</span>;
}

function channelBadge(ch: string) {
  const color = ch === "sms"
    ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
    : ch === "whatsapp"
    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
    : "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400";
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${color}`}>{CHANNEL_LABELS[ch] || ch}</span>;
}

function fmtTime(iso: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function Workflows() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t } = useTranslation();
  const isAdmin = user?.role === "admin";

  const [rules, setRules] = useState<any[]>([]);
  const [rateLimits, setRateLimits] = useState({ max_per_lead_per_day: 3, max_per_lead_per_week: 10 });
  const [log, setLog] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<any>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, any>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savingLimits, setSavingLimits] = useState(false);
  const [showAddRule, setShowAddRule] = useState(false);
  const [newRule, setNewRule] = useState({
    name: "", description: "",
    config: { threshold_minutes: 60, channel: "sms", template_id: "followup", template_body: SMS_TEMPLATES[0].body, max_per_lead_per_day: 1 },
  });
  const [savingNew, setSavingNew] = useState(false);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [r, l, g] = await Promise.all([
        api.get("/api/workflows/rules"),
        api.get("/api/workflows/log"),
        api.get("/api/workflows/rate-limits"),
      ]);
      setRules(r.data.rules || []);
      setLog(l.data.items || []);
      setRateLimits(g.data);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const handleToggleActive = async (rule: any) => {
    if (!isAdmin) return;
    const next = !rule.active;
    setRules(prev => prev.map(r => r.rule_id === rule.rule_id ? { ...r, active: next } : r));
    try {
      await api.put(`/api/workflows/rules/${rule.rule_id}`, { active: next });
    } catch {
      setRules(prev => prev.map(r => r.rule_id === rule.rule_id ? { ...r, active: rule.active } : r));
      toast({ title: "Update failed", variant: "destructive" });
    }
  };

  const getDraft = (rule: any) => drafts[rule.rule_id] ?? rule.config ?? {};
  const setDraft = (ruleId: string, field: string, value: any) =>
    setDrafts(p => ({ ...p, [ruleId]: { ...(p[ruleId] ?? {}), [field]: value } }));

  const handleSaveRule = async (rule: any) => {
    if (!isAdmin) return;
    setSavingId(rule.rule_id);
    const config = getDraft(rule);
    try {
      await api.put(`/api/workflows/rules/${rule.rule_id}`, { config });
      setRules(prev => prev.map(r => r.rule_id === rule.rule_id ? { ...r, config } : r));
      setDrafts(p => { const n = { ...p }; delete n[rule.rule_id]; return n; });
      toast({ title: "Rule saved" });
    } catch { toast({ title: "Save failed", variant: "destructive" }); }
    finally { setSavingId(null); }
  };

  const handleDeleteRule = async (rule: any) => {
    if (!window.confirm(`Delete rule "${rule.name}"?`)) return;
    try {
      await api.delete(`/api/workflows/rules/${rule.rule_id}`);
      setRules(prev => prev.filter(r => r.rule_id !== rule.rule_id));
      toast({ title: "Rule deleted" });
    } catch (err: any) {
      toast({ title: "Error", description: err?.response?.data?.detail || "Failed", variant: "destructive" });
    }
  };

  const handleSaveLimits = async () => {
    setSavingLimits(true);
    try {
      await api.put("/api/workflows/rate-limits", rateLimits);
      toast({ title: "Rate limits saved" });
    } catch { toast({ title: "Save failed", variant: "destructive" }); }
    finally { setSavingLimits(false); }
  };

  const handleRunNow = async () => {
    setRunning(true);
    setRunResult(null);
    try {
      const res = await api.post("/api/workflows/run");
      setRunResult(res.data);
      toast({ title: "Workflow run complete", description: res.data.message });
      const logRes = await api.get("/api/workflows/log");
      setLog(logRes.data.items || []);
    } catch (err: any) {
      toast({ title: "Run failed", description: err?.response?.data?.detail || "Error", variant: "destructive" });
    } finally { setRunning(false); }
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNew(true);
    try {
      const res = await api.post("/api/workflows/rules", newRule);
      setRules(prev => [...prev, res.data]);
      setShowAddRule(false);
      setNewRule({ name: "", description: "", config: { threshold_minutes: 60, channel: "sms", template_id: "followup", template_body: SMS_TEMPLATES[0].body, max_per_lead_per_day: 1 } });
      toast({ title: "Rule created" });
    } catch (err: any) {
      toast({ title: "Create failed", description: err?.response?.data?.detail || "Error", variant: "destructive" });
    } finally { setSavingNew(false); }
  };

  const templateOptions = (ch: string) => ch === "whatsapp" ? WA_TEMPLATES : ch === "email" ? EMAIL_TEMPLATES : SMS_TEMPLATES;

  const activeCount = rules.filter(r => r.active).length;

  return (
    <Layout title={t("workflows.title")}>
      <div className="max-w-5xl mx-auto space-y-6">

        {/* ── Page header ─────────────────────────────────────────────── */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold font-heading flex items-center gap-2">
              <Timer className="w-6 h-6 text-accent" /> Automated Workflows
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Auto-send SMS/WhatsApp when follow-up tasks go overdue. {activeCount > 0 ? <span className="text-emerald-500 font-medium">{activeCount} rule{activeCount !== 1 ? "s" : ""} active.</span> : <span className="text-amber-500">No active rules — enable a rule to start.</span>}
            </p>
          </div>
          <Button
            className="bg-accent hover:bg-accent/90 text-white flex-shrink-0"
            onClick={handleRunNow}
            disabled={running}
            data-testid="run-now-btn"
          >
            {running
              ? <><span className="w-4 h-4 mr-1.5 border-2 border-white border-t-transparent rounded-full animate-spin inline-block" />Running...</>
              : <><Play className="w-4 h-4 mr-1.5" />Run Now</>
            }
          </Button>
        </div>

        {/* ── Last run result ──────────────────────────────────────────── */}
        {runResult && (
          <Card className="p-4" data-testid="run-result-banner">
            <div className="flex items-center gap-2 mb-2">
              <Zap className="w-4 h-4 text-accent" />
              <span className="font-semibold text-sm">Last Run Result</span>
            </div>
            <p className="text-sm text-muted-foreground mb-3">{runResult.message}</p>
            <div className="flex gap-4 text-sm">
              <div className="text-center"><p className="font-bold text-xl">{runResult.processed}</p><p className="text-xs text-muted-foreground">Processed</p></div>
              <div className="text-center"><p className="font-bold text-xl text-emerald-500">{runResult.sent}</p><p className="text-xs text-muted-foreground">Sent</p></div>
              <div className="text-center"><p className="font-bold text-xl text-amber-500">{runResult.skipped}</p><p className="text-xs text-muted-foreground">Skipped</p></div>
              <div className="text-center"><p className="font-bold text-xl text-red-500">{runResult.errors}</p><p className="text-xs text-muted-foreground">Errors</p></div>
            </div>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* ── Rules column ────────────────────────────────────────────── */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Rules ({rules.length})</h2>
              {isAdmin && (
                <Button size="sm" variant="outline" onClick={() => setShowAddRule(true)} data-testid="add-rule-btn">
                  <Plus className="w-3.5 h-3.5 mr-1" /> Add Rule
                </Button>
              )}
            </div>

            {loading ? (
              [...Array(2)].map((_, i) => <div key={i} className="h-16 bg-muted animate-pulse rounded-xl" />)
            ) : rules.length === 0 ? (
              <Card className="p-6 text-center text-muted-foreground text-sm">No rules yet.</Card>
            ) : rules.map(rule => {
              const isExpanded = expandedId === rule.rule_id;
              const draft = getDraft(rule);
              const tpls = templateOptions(draft.channel || rule.config?.channel || "sms");

              return (
                <Card key={rule.rule_id} className="overflow-hidden" data-testid={`rule-card-${rule.rule_id}`}>
                  {/* Card header */}
                  <div
                    className="flex items-center gap-3 p-4 cursor-pointer hover:bg-muted/30 transition-colors"
                    onClick={() => setExpandedId(isExpanded ? null : rule.rule_id)}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm">{rule.name}</span>
                        {rule.is_builtin && <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-medium uppercase tracking-wide">Built-in</span>}
                        {channelBadge(rule.config?.channel || "sms")}
                        {rule.active
                          ? <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 font-medium">Active</span>
                          : <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">Inactive</span>
                        }
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Threshold: {rule.config?.threshold_minutes ?? 60} min · Limit: {rule.config?.max_per_lead_per_day ?? 1}/day per lead
                      </p>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0" onClick={e => e.stopPropagation()}>
                      {isAdmin && (
                        <button
                          onClick={() => handleToggleActive(rule)}
                          className={`relative w-10 h-5 rounded-full transition-colors ${rule.active ? "bg-emerald-500" : "bg-muted"}`}
                          title={rule.active ? "Deactivate" : "Activate"}
                          data-testid={`toggle-rule-${rule.rule_id}`}
                        >
                          <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${rule.active ? "translate-x-5" : ""}`} />
                        </button>
                      )}
                    </div>
                    {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground flex-shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
                  </div>

                  {/* Expanded config */}
                  {isExpanded && (
                    <div className="border-t border-border p-4 space-y-4 bg-muted/20">
                      {rule.description && <p className="text-xs text-muted-foreground">{rule.description}</p>}

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label className="text-xs">Threshold (minutes overdue)</Label>
                          <Input
                            type="number" min={0}
                            value={draft.threshold_minutes ?? rule.config?.threshold_minutes ?? 60}
                            onChange={e => setDraft(rule.rule_id, "threshold_minutes", parseInt(e.target.value) || 0)}
                            disabled={!isAdmin}
                            className="h-8 text-sm"
                            data-testid={`threshold-${rule.rule_id}`}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs">Max messages / lead / day</Label>
                          <Input
                            type="number" min={1} max={10}
                            value={draft.max_per_lead_per_day ?? rule.config?.max_per_lead_per_day ?? 1}
                            onChange={e => setDraft(rule.rule_id, "max_per_lead_per_day", parseInt(e.target.value) || 1)}
                            disabled={!isAdmin}
                            className="h-8 text-sm"
                            data-testid={`max-per-day-${rule.rule_id}`}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs">Channel</Label>
                          <Select
                            value={draft.channel ?? rule.config?.channel ?? "sms"}
                            onValueChange={v => {
                              setDraft(rule.rule_id, "channel", v);
                              const tpl = (v === "whatsapp" ? WA_TEMPLATES : SMS_TEMPLATES)[0];
                              setDraft(rule.rule_id, "template_id", tpl.id);
                              setDraft(rule.rule_id, "template_body", tpl.body);
                            }}
                            disabled={!isAdmin}
                          >
                            <SelectTrigger className="h-8 text-sm" data-testid={`channel-select-${rule.rule_id}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="sms">SMS</SelectItem>
                              <SelectItem value="whatsapp">WhatsApp</SelectItem>
                              <SelectItem value="email">Email</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs">Template</Label>
                          <Select
                            value={draft.template_id ?? rule.config?.template_id ?? "followup"}
                            onValueChange={v => {
                              const tpl = tpls.find(t => t.id === v);
                              setDraft(rule.rule_id, "template_id", v);
                              if (tpl) setDraft(rule.rule_id, "template_body", tpl.body);
                            }}
                            disabled={!isAdmin}
                          >
                            <SelectTrigger className="h-8 text-sm" data-testid={`template-select-${rule.rule_id}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {tpls.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label className="text-xs">Message Body (supports variables: {"{lead_name}"}, {"{agent_name}"}, {"{company}"})</Label>
                        <textarea
                          className="w-full border border-input rounded-md p-2.5 text-sm bg-transparent min-h-20 resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                          value={draft.template_body ?? rule.config?.template_body ?? ""}
                          onChange={e => setDraft(rule.rule_id, "template_body", e.target.value)}
                          disabled={!isAdmin}
                          data-testid={`template-body-${rule.rule_id}`}
                        />
                      </div>

                      {isAdmin && (
                        <div className="flex items-center gap-2 pt-1">
                          <Button
                            size="sm"
                            className="bg-accent hover:bg-accent/90 text-white h-8 text-xs"
                            onClick={() => handleSaveRule(rule)}
                            disabled={savingId === rule.rule_id}
                            data-testid={`save-rule-${rule.rule_id}`}
                          >
                            {savingId === rule.rule_id
                              ? <><span className="w-3 h-3 mr-1 border-2 border-white border-t-transparent rounded-full animate-spin inline-block" />Saving...</>
                              : <><Save className="w-3 h-3 mr-1" />Save Changes</>
                            }
                          </Button>
                          {!rule.is_builtin && (
                            <Button
                              size="sm" variant="ghost"
                              className="h-8 text-xs text-muted-foreground hover:text-destructive"
                              onClick={() => handleDeleteRule(rule)}
                              data-testid={`delete-rule-${rule.rule_id}`}
                            >
                              <Trash2 className="w-3 h-3 mr-1" /> Delete Rule
                            </Button>
                          )}
                          {rule.is_builtin && (
                            <span className="text-xs text-muted-foreground italic">Built-in rules cannot be deleted</span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>

          {/* ── Rate limits column ───────────────────────────────────────── */}
          <div className="space-y-4">
            <Card className="p-5 space-y-4" data-testid="rate-limits-card">
              <div>
                <h3 className="font-semibold text-sm flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" /> Global Rate Limits
                </h3>
                <p className="text-xs text-muted-foreground mt-1">Override all rules — prevents message spam regardless of rule config.</p>
              </div>
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Max per lead per day</Label>
                  <Input
                    type="number" min={1} max={20}
                    value={rateLimits.max_per_lead_per_day}
                    onChange={e => setRateLimits(p => ({ ...p, max_per_lead_per_day: parseInt(e.target.value) || 1 }))}
                    disabled={!isAdmin}
                    className="h-8 text-sm"
                    data-testid="global-max-day"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Max per lead per week</Label>
                  <Input
                    type="number" min={1} max={50}
                    value={rateLimits.max_per_lead_per_week}
                    onChange={e => setRateLimits(p => ({ ...p, max_per_lead_per_week: parseInt(e.target.value) || 1 }))}
                    disabled={!isAdmin}
                    className="h-8 text-sm"
                    data-testid="global-max-week"
                  />
                </div>
                {isAdmin && (
                  <Button
                    size="sm"
                    className="w-full bg-accent hover:bg-accent/90 text-white h-8 text-xs"
                    onClick={handleSaveLimits}
                    disabled={savingLimits}
                    data-testid="save-limits-btn"
                  >
                    {savingLimits
                      ? <><span className="w-3 h-3 mr-1 border-2 border-white border-t-transparent rounded-full animate-spin inline-block" />Saving...</>
                      : <><Save className="w-3 h-3 mr-1" />Save Limits</>
                    }
                  </Button>
                )}
              </div>
            </Card>

            {/* Priority legend */}
            <Card className="p-4 space-y-2">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Rate Limit Priority</p>
              <ol className="space-y-1.5 text-xs text-muted-foreground">
                <li className="flex items-start gap-2"><span className="w-4 h-4 rounded-full bg-red-100 text-red-700 text-[10px] flex items-center justify-center font-bold flex-shrink-0 mt-0.5">1</span><span><strong className="text-foreground">Global daily</strong> — hard cap, overrides all</span></li>
                <li className="flex items-start gap-2"><span className="w-4 h-4 rounded-full bg-red-100 text-red-700 text-[10px] flex items-center justify-center font-bold flex-shrink-0 mt-0.5">2</span><span><strong className="text-foreground">Global weekly</strong> — across entire week</span></li>
                <li className="flex items-start gap-2"><span className="w-4 h-4 rounded-full bg-amber-100 text-amber-700 text-[10px] flex items-center justify-center font-bold flex-shrink-0 mt-0.5">3</span><span><strong className="text-foreground">Per-rule daily</strong> — per-rule limit</span></li>
              </ol>
            </Card>
          </div>
        </div>

        {/* ── Execution log ──────────────────────────────────────────────── */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Execution Log <span className="text-xs text-muted-foreground font-normal">({log.length} entries)</span></h2>
            <Button size="sm" variant="ghost" onClick={fetchAll} className="h-7 text-xs" data-testid="refresh-log-btn">
              <RefreshCw className="w-3.5 h-3.5 mr-1" /> Refresh
            </Button>
          </div>
          <Card className="overflow-hidden">
            {log.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-10">No executions yet. Click "Run Now" to start.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm" data-testid="execution-log-table">
                  <thead className="border-b border-border bg-muted/30">
                    <tr>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground">Time</th>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground">Lead</th>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground">Rule</th>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground">Ch</th>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground">Status</th>
                      <th className="px-4 py-2.5 text-left text-xs font-semibold text-muted-foreground">Reason / SID</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {log.map((entry, i) => (
                      <tr key={entry.log_id || i} className="hover:bg-muted/20" data-testid={`log-row-${i}`}>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">{fmtTime(entry.executed_at)}</td>
                        <td className="px-4 py-2.5 font-medium text-xs max-w-[120px] truncate">{entry.lead_name || entry.lead_id}</td>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground max-w-[140px] truncate">{entry.rule_name}</td>
                        <td className="px-4 py-2.5">{channelBadge(entry.channel)}</td>
                        <td className="px-4 py-2.5">{statusBadge(entry.status)}</td>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground max-w-[200px] truncate">{entry.twilio_sid || entry.reason || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* ── Add Rule Dialog ──────────────────────────────────────────────── */}
      <Dialog open={showAddRule} onOpenChange={setShowAddRule}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Plus className="w-4 h-4" /> Add Workflow Rule</DialogTitle></DialogHeader>
          <form onSubmit={handleAddRule} className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <Label>Rule Name *</Label>
              <Input
                value={newRule.name}
                onChange={e => setNewRule(p => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Weekend Follow-up"
                required
                data-testid="new-rule-name"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input
                value={newRule.description}
                onChange={e => setNewRule(p => ({ ...p, description: e.target.value }))}
                placeholder="Optional description..."
                data-testid="new-rule-description"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Threshold (minutes)</Label>
                <Input
                  type="number" min={0}
                  value={newRule.config.threshold_minutes}
                  onChange={e => setNewRule(p => ({ ...p, config: { ...p.config, threshold_minutes: parseInt(e.target.value) || 0 } }))}
                  className="h-8 text-sm"
                  data-testid="new-rule-threshold"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Max / lead / day</Label>
                <Input
                  type="number" min={1} max={10}
                  value={newRule.config.max_per_lead_per_day}
                  onChange={e => setNewRule(p => ({ ...p, config: { ...p.config, max_per_lead_per_day: parseInt(e.target.value) || 1 } }))}
                  className="h-8 text-sm"
                  data-testid="new-rule-max-per-day"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Channel</Label>
                <Select
                  value={newRule.config.channel}
                  onValueChange={v => {
                    const tpl = (v === "whatsapp" ? WA_TEMPLATES : SMS_TEMPLATES)[0];
                    setNewRule(p => ({ ...p, config: { ...p.config, channel: v, template_id: tpl.id, template_body: tpl.body } }));
                  }}
                >
                  <SelectTrigger className="h-8 text-sm" data-testid="new-rule-channel">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sms">SMS</SelectItem>
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                    <SelectItem value="email">Email</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Template</Label>
                <Select
                  value={newRule.config.template_id}
                  onValueChange={v => {
                    const tpls = templateOptions(newRule.config.channel);
                    const tpl = tpls.find(t => t.id === v);
                    setNewRule(p => ({ ...p, config: { ...p.config, template_id: v, template_body: tpl?.body ?? p.config.template_body } }));
                  }}
                >
                  <SelectTrigger className="h-8 text-sm" data-testid="new-rule-template">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {templateOptions(newRule.config.channel).map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Message Body</Label>
              <textarea
                className="w-full border border-input rounded-md p-2.5 text-sm bg-transparent min-h-20 resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                value={newRule.config.template_body}
                onChange={e => setNewRule(p => ({ ...p, config: { ...p.config, template_body: e.target.value } }))}
                required
                data-testid="new-rule-body"
              />
            </div>
            <Button type="submit" className="w-full bg-accent hover:bg-accent/90 text-white" disabled={savingNew} data-testid="save-new-rule-btn">
              {savingNew ? "Creating..." : "Create Rule"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
