// Settings — 9-tab revamp: Profile, Team, General, Pipeline, Custom Fields, AI, Lead Capture, Sources, Integrations
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Save, Bot, Copy, Check, Loader2, Plus, ChevronUp, ChevronDown, X, ExternalLink } from "lucide-react";
import Layout from "@/components/Layout";
import { useAuth, api } from "@/contexts/AuthContext";
import { useSearchParams } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useTheme } from "@/contexts/ThemeContext";
import { IntegrationsTab } from "@/components/settings/IntegrationsTab";
import { CustomFieldsTab } from "@/components/settings/CustomFieldsTab";

const WS_KEY = "crm_workspace_settings";
const loadWS = () => {
  try { const s = localStorage.getItem(WS_KEY); return s ? JSON.parse(s) : {}; } catch { return {}; }
};

const STAGE_PRESETS = ["#6366f1","#3b82f6","#06b6d4","#10b981","#22c55e","#f59e0b","#f97316","#ef4444","#8b5cf6","#ec4899","#64748b"];

export default function Settings() {
  const { user, checkAuth } = useAuth();
  const { toast } = useToast();
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") || "profile";

  // ── Profile state ──────────────────────────────────────────────────────────
  const [profileForm, setProfileForm] = useState({ name: user?.name || "", email: user?.email || "", phone: user?.phone || "", currentPassword: "", newPassword: "" });

  // ── Team state ─────────────────────────────────────────────────────────────
  const [teamUsers, setTeamUsers] = useState<any[]>([]);
  const [loadingTeam, setLoadingTeam] = useState(false);
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUser, setNewUser] = useState({ name: "", email: "", password: "", role: "agent", phone: "" });

  // ── General (workspace) state ──────────────────────────────────────────────
  const wsDefaults = { currency: "USD", dateFormat: "MM/DD/YYYY", companyName: "PropNex", autoAssign: false };
  type WsType = typeof wsDefaults;
  const [ws, setWs] = useState<WsType>(() => ({ ...wsDefaults, ...loadWS() }));
  const [savingWs, setSavingWs] = useState(false);

  // ── Pipeline state ─────────────────────────────────────────────────────────
  const [stages, setStages] = useState<{ name: string; color: string }[]>([]);
  const [savingStages, setSavingStages] = useState(false);
  const [newStageName, setNewStageName] = useState("");

  // ── Sources state ──────────────────────────────────────────────────────────
  const [sources, setSources] = useState<string[]>([]);
  const [savingSources, setSavingSources] = useState(false);
  const [newSource, setNewSource] = useState("");

  // ── AI state ───────────────────────────────────────────────────────────────
  const [aiConfig, setAiConfig] = useState<any>(null);
  const [aiModels, setAiModels] = useState<any[]>([]);
  const [savingAi, setSavingAi] = useState(false);

  // ── Lead Capture state ─────────────────────────────────────────────────────
  const [copied, setCopied] = useState(false);
  const captureUrl = `${import.meta.env.REACT_APP_BACKEND_URL || window.location.origin}/capture`;

  // ── Integrations state (now handled by IntegrationsTab component) ─────────

  // ── Data fetching ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (user?.role !== "agent") {
      setLoadingTeam(true);
      api.get("/api/users/team-stats")
        .then(r => {
          // team-stats returns {team_count, total_leads, breakdown} - we need full user list
          return api.get("/api/users").then(usersResp => setTeamUsers(usersResp.data.users || []));
        })
        .catch(() => api.get("/api/users").then(r => setTeamUsers(r.data.users || [])))
        .finally(() => setLoadingTeam(false));
    }
    api.get("/api/workspace/config/pipeline_stages").then(r => {
      const val = r.data.value;
      if (Array.isArray(val)) {
        setStages(val.map(s => typeof s === "string" ? { name: s, color: "#6366f1" } : s));
      }
    }).catch(() => {});
    api.get("/api/workspace/config/lead_sources").then(r => {
      if (Array.isArray(r.data.value)) setSources(r.data.value);
    }).catch(() => {});
    api.get("/api/ai/config").then(r => {
      const available = r.data.available_models || [];
      const active = available.find((m: any) => m.model === r.data.model)?.id || "";
      setAiConfig({ ...r.data, active_model: active });
      setAiModels(available);
    }).catch(() => {});
  }, [user]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleSaveGeneral = async () => {
    setSavingWs(true);
    localStorage.setItem(WS_KEY, JSON.stringify(ws));
    try { await api.put("/api/public/workspace-settings", { auto_assign: ws.autoAssign }); }
    catch { /* ignore */ }
    toast({ title: "General settings saved" });
    setSavingWs(false);
  };

  const handleSaveStages = async () => {
    setSavingStages(true);
    try {
      await api.put("/api/workspace/config/pipeline_stages", { value: stages });
      toast({ title: "Pipeline stages saved" });
    } catch { toast({ title: "Save failed", variant: "destructive" }); }
    finally { setSavingStages(false); }
  };

  const handleAddStage = () => {
    if (!newStageName.trim()) return;
    setStages(p => [...p, { name: newStageName.trim(), color: STAGE_PRESETS[p.length % STAGE_PRESETS.length] }]);
    setNewStageName("");
  };

  const handleSaveSources = async () => {
    setSavingSources(true);
    try {
      await api.put("/api/workspace/config/lead_sources", { value: sources });
      toast({ title: "Lead sources saved" });
    } catch { toast({ title: "Save failed", variant: "destructive" }); }
    finally { setSavingSources(false); }
  };

  const handleAddSource = () => {
    if (!newSource.trim() || sources.includes(newSource.trim())) return;
    setSources(p => [...p, newSource.trim()]);
    setNewSource("");
  };

  const handleSaveAiModel = async (modelId: string) => {
    setSavingAi(true);
    try { await api.post("/api/ai/config", { model_id: modelId }); setAiConfig((p: any) => ({ ...p, active_model: modelId })); toast({ title: "AI model saved" }); }
    catch { toast({ title: "Save failed", variant: "destructive" }); }
    finally { setSavingAi(false); }
  };

  const handleCopyUrl = () => { navigator.clipboard.writeText(captureUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/api/users", newUser);
      toast({ title: "Team member added" });
      setShowAddUser(false);
      setNewUser({ name: "", email: "", password: "", role: "agent", phone: "" });
      api.get("/api/users/team-stats").then(r => setTeamUsers(r.data.team)).catch(() => {});
    } catch (err: any) { toast({ title: "Error", description: err?.response?.data?.detail || "Failed", variant: "destructive" }); }
  };

  const handleSaveProfile = async () => {
    try {
      await api.put(`/api/users/${user?.user_id}`, {
        name: profileForm.name,
        ...(profileForm.phone ? { phone: profileForm.phone } : {}),
      });
      await checkAuth();
      toast({ title: "Profile updated" });
    } catch (err: any) {
      toast({ title: "Update failed", description: err?.response?.data?.detail || "Error", variant: "destructive" });
    }
  };

  const handleRoleChange = async (userId: string, newRole: string) => {
    try {
      await api.put(`/api/users/${userId}`, { role: newRole });
      setTeamUsers(prev => prev.map(u => u.user_id === userId ? { ...u, role: newRole } : u));
      toast({ title: "Role updated" });
    } catch (err: any) {
      toast({ title: "Update failed", description: err?.response?.data?.detail || "Error", variant: "destructive" });
    }
  };

  return (
    <Layout title={t("settings.title")}>
      <div className="max-w-4xl mx-auto">
        <Tabs defaultValue={initialTab}>
          <TabsList className="flex flex-nowrap overflow-x-auto gap-1 h-auto mb-6 bg-muted/50 p-1 rounded-xl [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]" data-testid="settings-tabs">

            <TabsTrigger value="profile" data-testid="tab-profile">Profile</TabsTrigger>
            {user?.role !== "agent" && <TabsTrigger value="team" data-testid="tab-team">Team</TabsTrigger>}
            <TabsTrigger value="general" data-testid="tab-general">General</TabsTrigger>
            <TabsTrigger value="pipeline" data-testid="tab-pipeline">Pipeline</TabsTrigger>
            <TabsTrigger value="custom-fields" data-testid="tab-custom-fields">Custom Fields</TabsTrigger>
            {user?.role === "admin" && <TabsTrigger value="ai" data-testid="tab-ai">AI</TabsTrigger>}
            <TabsTrigger value="lead-capture" data-testid="tab-lead-capture">Lead Capture</TabsTrigger>
            <TabsTrigger value="sources" data-testid="tab-sources">Sources</TabsTrigger>
            {user?.role === "admin" && <TabsTrigger value="integrations" data-testid="tab-integrations">Integrations</TabsTrigger>}
          </TabsList>

          {/* ── Profile Tab ────────────────────────────────────────────── */}
          <TabsContent value="profile">
            <Card className="p-6 space-y-4">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-14 h-14 rounded-full bg-accent/10 flex items-center justify-center text-xl font-bold text-accent">
                  {user?.name?.[0]?.toUpperCase() || "U"}
                </div>
                <div>
                  <p className="font-semibold">{user?.name}</p>
                  <p className="text-xs text-muted-foreground capitalize">{user?.role}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Full Name</Label>
                  <Input value={profileForm.name} onChange={e => setProfileForm(p => ({ ...p, name: e.target.value }))} data-testid="profile-name" />
                </div>
                <div className="space-y-1.5">
                  <Label>Email</Label>
                  <Input value={profileForm.email} disabled className="cursor-not-allowed" data-testid="profile-email" />
                  <p className="text-xs text-muted-foreground">(cannot be changed)</p>
                </div>
                <div className="space-y-1.5">
                  <Label>Phone</Label>
                  <Input value={profileForm.phone} onChange={e => setProfileForm(p => ({ ...p, phone: e.target.value }))} data-testid="profile-phone" />
                </div>
              </div>
              <Button className="bg-accent hover:bg-accent/90 text-white w-full sm:w-auto" onClick={handleSaveProfile} data-testid="save-profile-btn">
                <Save className="w-4 h-4 mr-1.5" /> Save Profile
              </Button>
              <div className="border-t border-border pt-4 space-y-1.5">
                <Label>Appearance</Label>
                <div className="flex gap-3 mt-1">
                  <button className={`flex-1 p-3 rounded-xl border-2 text-sm font-medium transition-all ${theme === "light" ? "border-accent bg-accent/5" : "border-border"}`} onClick={() => theme === "dark" && toggleTheme()} data-testid="theme-light-btn">
                    <div className="w-10 h-7 bg-white rounded border mx-auto mb-1.5 shadow-sm" /> Light
                  </button>
                  <button className={`flex-1 p-3 rounded-xl border-2 text-sm font-medium transition-all ${theme === "dark" ? "border-accent bg-accent/5" : "border-border"}`} onClick={() => theme === "light" && toggleTheme()} data-testid="theme-dark-btn">
                    <div className="w-10 h-7 bg-gray-900 rounded border border-gray-700 mx-auto mb-1.5" /> Dark
                  </button>
                </div>
              </div>
            </Card>
          </TabsContent>

          {/* ── Team Tab ───────────────────────────────────────────────── */}
          {user?.role !== "agent" && (
            <TabsContent value="team">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">Team Members ({teamUsers.length})</h3>
                  {user?.role === "admin" && (
                    <Button size="sm" className="bg-accent hover:bg-accent/90 text-white h-8 text-xs" onClick={() => setShowAddUser(true)} data-testid="add-user-btn">
                      <Plus className="w-3.5 h-3.5 mr-1" /> Add Member
                    </Button>
                  )}
                </div>
                {loadingTeam ? (
                  [...Array(3)].map((_, i) => <div key={i} className="h-16 bg-muted animate-pulse rounded-xl" />)
                ) : (
                  teamUsers.map(u => (
                    <Card key={u.user_id} className="p-4 flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-accent/10 flex items-center justify-center text-sm font-bold text-accent flex-shrink-0">{u.name?.[0]?.toUpperCase()}</div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{u.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        {user?.role === "admin" && u.user_id !== user?.user_id ? (
                          <Select value={u.role} onValueChange={v => handleRoleChange(u.user_id, v)}>
                            <SelectTrigger className="h-7 w-28 text-xs" data-testid={`role-select-${u.user_id}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {["admin", "manager", "agent"].map(r => <SelectItem key={r} value={r} className="capitalize">{r}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        ) : (
                          <span className="text-xs px-2 py-0.5 bg-muted rounded-full capitalize font-medium">{u.role}</span>
                        )}
                        <p className="text-xs text-muted-foreground mt-1">{u.leads_count ?? 0} leads · {u.won_count ?? 0} won</p>
                      </div>
                    </Card>
                  ))
                )}
              </div>
            </TabsContent>
          )}

          {/* ── General Tab ────────────────────────────────────────────── */}
          <TabsContent value="general">
            <div className="space-y-4">
              <Card className="p-6 space-y-4">
                <h3 className="font-bold font-heading">Company & Regional</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5 col-span-2">
                    <Label>Company Name</Label>
                    <Input value={ws.companyName || ""} onChange={e => setWs(p => ({ ...p, companyName: e.target.value }))} placeholder="PropNex" data-testid="company-name-input" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Currency</Label>
                    <Select value={ws.currency} onValueChange={v => setWs(p => ({ ...p, currency: v }))}>
                      <SelectTrigger data-testid="currency-select"><SelectValue /></SelectTrigger>
                      <SelectContent>{["USD","EUR","GBP","AED","SGD","AUD","CAD"].map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Date Format</Label>
                    <Select value={ws.dateFormat} onValueChange={v => setWs(p => ({ ...p, dateFormat: v }))}>
                      <SelectTrigger data-testid="date-format-select"><SelectValue /></SelectTrigger>
                      <SelectContent>{["MM/DD/YYYY","DD/MM/YYYY","YYYY-MM-DD"].map(f => <SelectItem key={f} value={f}>{f}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="flex items-center justify-between py-3 border-t border-border">
                  <div>
                    <p className="text-sm font-medium">Auto-assign new leads</p>
                    <p className="text-xs text-muted-foreground">Distribute leads via round-robin</p>
                  </div>
                  <button onClick={() => setWs(p => ({ ...p, autoAssign: !p.autoAssign }))} className={`relative w-11 h-6 rounded-full transition-colors ${ws.autoAssign ? "bg-accent" : "bg-muted"}`} data-testid="auto-assign-toggle">
                    <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${ws.autoAssign ? "translate-x-5" : ""}`} />
                  </button>
                </div>
                <Button className="bg-accent hover:bg-accent/90 text-white" onClick={handleSaveGeneral} disabled={savingWs} data-testid="save-general-btn">
                  {savingWs ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />} Save General Settings
                </Button>
              </Card>
            </div>
          </TabsContent>

          {/* ── Pipeline Tab ───────────────────────────────────────────── */}
          <TabsContent value="pipeline">
            <div className="space-y-4">
              <Card className="p-6 space-y-4">
                <h3 className="font-bold font-heading">Pipeline Stages</h3>
                <p className="text-sm text-muted-foreground">Define stages for your Kanban board. Each stage can have a custom color.</p>
                <div className="space-y-2" data-testid="pipeline-stages-list">
                  {stages.map((stage, i) => (
                    <div key={i} className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg border border-border" data-testid={`stage-row-${i}`}>
                      <div className="w-4 h-4 rounded-full flex-shrink-0" style={{ backgroundColor: stage.color }} />
                      <span className="flex-1 text-sm font-medium">{stage.name}</span>
                      {/* Color swatches */}
                      <div className="flex gap-1 flex-shrink-0">
                        {STAGE_PRESETS.map(c => (
                          <button key={c} onClick={() => setStages(p => p.map((s, idx) => idx === i ? { ...s, color: c } : s))}
                            className={`w-4 h-4 rounded-full transition-transform hover:scale-110 ${stage.color === c ? "ring-2 ring-offset-1 ring-foreground" : ""}`}
                            style={{ backgroundColor: c }} title={c} />
                        ))}
                      </div>
                      <div className="flex gap-1 flex-shrink-0">
                        <button onClick={() => setStages(p => { const n = [...p]; if (i > 0) { [n[i-1], n[i]] = [n[i], n[i-1]]; } return n; })} disabled={i === 0} className="p-1 hover:bg-muted rounded disabled:opacity-30"><ChevronUp className="w-3.5 h-3.5" /></button>
                        <button onClick={() => setStages(p => { const n = [...p]; if (i < n.length-1) { [n[i], n[i+1]] = [n[i+1], n[i]]; } return n; })} disabled={i === stages.length-1} className="p-1 hover:bg-muted rounded disabled:opacity-30"><ChevronDown className="w-3.5 h-3.5" /></button>
                        <button onClick={() => setStages(p => p.filter((_, idx) => idx !== i))} className="p-1 hover:bg-destructive/10 text-muted-foreground hover:text-destructive rounded"><X className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                  ))}
                  {stages.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">No stages. Add your first stage below.</p>}
                </div>
                <div className="flex gap-2">
                  <Input value={newStageName} onChange={e => setNewStageName(e.target.value)} placeholder="Stage name..." className="flex-1" onKeyDown={e => e.key === "Enter" && handleAddStage()} data-testid="new-stage-input" />
                  <Button variant="outline" onClick={handleAddStage} data-testid="add-stage-btn"><Plus className="w-4 h-4" /></Button>
                </div>
                <Button className="bg-accent hover:bg-accent/90 text-white" onClick={handleSaveStages} disabled={savingStages} data-testid="save-stages-btn">
                  {savingStages ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />} Save Stages
                </Button>
              </Card>
            </div>
          </TabsContent>

          {/* ── Custom Fields Tab ──────────────────────────────────────── */}
          <TabsContent value="custom-fields">
            <CustomFieldsTab />
          </TabsContent>

          {/* ── AI Tab ─────────────────────────────────────────────────── */}
          {user?.role === "admin" && (
            <TabsContent value="ai">
              <Card className="p-6 space-y-5">
                <div className="flex items-center gap-2">
                  <Bot className="w-5 h-5 text-accent" />
                  <h3 className="font-bold font-heading">AI Model Configuration</h3>
                </div>
                <p className="text-sm text-muted-foreground">Select the AI model for lead scoring, property matching, and description generation.</p>
                <div className="space-y-2">
                  <Label>Active Model</Label>
                  <Select value={aiConfig?.active_model || ""} onValueChange={handleSaveAiModel} disabled={savingAi}>
                    <SelectTrigger data-testid="ai-model-select"><SelectValue placeholder="Select a model..." /></SelectTrigger>
                    <SelectContent>
                      {aiModels.map((m: any) => (
                        <SelectItem key={m.id} value={m.id}>
                          <span className="font-medium">{m.label}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {aiConfig?.active_model && (
                  <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-lg">
                    <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-400">Active</p>
                    <p className="text-sm font-medium text-emerald-700 dark:text-emerald-300 mt-0.5">{aiModels.find((m: any) => m.id === aiConfig.active_model)?.label || aiConfig.active_model}</p>
                  </div>
                )}
              </Card>
            </TabsContent>
          )}

          {/* ── Lead Capture Tab ───────────────────────────────────────── */}
          <TabsContent value="lead-capture">
            <Card className="p-6 space-y-5">
              <div>
                <h3 className="font-bold font-heading">Public Lead Capture Form</h3>
                <p className="text-sm text-muted-foreground mt-1">An embeddable form that captures leads without requiring login. Share the link or embed as an iframe.</p>
              </div>
              <div className="space-y-2">
                <Label>Capture Form URL</Label>
                <div className="flex items-center gap-2">
                  <code className="flex-1 bg-muted text-xs px-3 py-2.5 rounded-lg font-mono truncate border border-border">{captureUrl}</code>
                  <Button variant="outline" size="sm" onClick={handleCopyUrl} data-testid="copy-capture-url-btn">
                    {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => window.open(captureUrl, "_blank", "noopener,noreferrer")} data-testid="open-capture-url-btn">
                    <ExternalLink className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Embed Code</Label>
                <div className="relative">
                  <code className="block bg-muted text-xs px-3 py-3 rounded-lg font-mono border border-border leading-relaxed break-all">
                    {`<iframe src="${captureUrl}" width="100%" height="600" frameborder="0"></iframe>`}
                  </code>
                </div>
              </div>
              <div className="p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                <p className="text-xs font-semibold text-blue-800 dark:text-blue-400 mb-1">How it works</p>
                <ul className="text-xs text-blue-700 dark:text-blue-500 space-y-1 list-disc list-inside">
                  <li>Form submits to your CRM automatically</li>
                  <li>Leads are created with "Public Form" source</li>
                  <li>Auto-assigned to agents if round-robin is enabled</li>
                </ul>
              </div>
            </Card>
          </TabsContent>

          {/* ── Sources Tab ────────────────────────────────────────────── */}
          <TabsContent value="sources">
            <Card className="p-6 space-y-4">
              <div>
                <h3 className="font-bold font-heading">Lead Sources</h3>
                <p className="text-sm text-muted-foreground mt-1">Sources appear in the lead creation form and capture form dropdowns.</p>
              </div>
              <div className="flex flex-wrap gap-2" data-testid="sources-list">
                {sources.map(s => (
                  <span key={s} className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-muted rounded-full font-medium group">
                    {s}
                    {user?.role === "admin" && (
                      <button onClick={() => setSources(p => p.filter(x => x !== s))} className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive" data-testid={`remove-source-${s}`}>
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </span>
                ))}
                {sources.length === 0 && <p className="text-sm text-muted-foreground">No sources defined yet.</p>}
              </div>
              {user?.role === "admin" && (
                <>
                  <div className="flex gap-2">
                    <Input value={newSource} onChange={e => setNewSource(e.target.value)} placeholder="Add a source..." className="flex-1" onKeyDown={e => e.key === "Enter" && handleAddSource()} data-testid="new-source-input" />
                    <Button variant="outline" onClick={handleAddSource} data-testid="add-source-btn"><Plus className="w-4 h-4" /></Button>
                  </div>
                  <Button className="bg-accent hover:bg-accent/90 text-white" onClick={handleSaveSources} disabled={savingSources} data-testid="save-sources-btn">
                    {savingSources ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />} Save Sources
                  </Button>
                </>
              )}
            </Card>
          </TabsContent>

          {/* ── Integrations Tab ───────────────────────────────────────── */}
          {user?.role === "admin" && (
            <TabsContent value="integrations">
              <IntegrationsTab />
            </TabsContent>
          )}
        </Tabs>
      </div>

      {/* Add User Dialog */}
      <Dialog open={showAddUser} onOpenChange={setShowAddUser}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Team Member</DialogTitle></DialogHeader>
          <form onSubmit={handleAddUser} className="space-y-3 pt-2">
            <Input placeholder="Full Name *" value={newUser.name} onChange={e => setNewUser(f => ({ ...f, name: e.target.value }))} required data-testid="new-user-name" />
            <Input placeholder="Email *" type="email" value={newUser.email} onChange={e => setNewUser(f => ({ ...f, email: e.target.value }))} required data-testid="new-user-email" />
            <Input placeholder="Password *" type="password" value={newUser.password} onChange={e => setNewUser(f => ({ ...f, password: e.target.value }))} required data-testid="new-user-password" />
            <Input placeholder="Phone" value={newUser.phone} onChange={e => setNewUser(f => ({ ...f, phone: e.target.value }))} />
            <Select value={newUser.role} onValueChange={v => setNewUser(f => ({ ...f, role: v }))}>
              <SelectTrigger data-testid="new-user-role"><SelectValue /></SelectTrigger>
              <SelectContent>{["admin","manager","agent"].map(r => <SelectItem key={r} value={r} className="capitalize">{r}</SelectItem>)}</SelectContent>
            </Select>
            <Button type="submit" className="w-full bg-accent hover:bg-accent/90 text-white" data-testid="save-user-btn">Create Member</Button>
          </form>
        </DialogContent>
      </Dialog>

    </Layout>
  );
}
