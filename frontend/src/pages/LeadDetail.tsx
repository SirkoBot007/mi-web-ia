// Lead detail page — full profile, AI score, communication log, matched properties
import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Brain, Phone, Mail, MapPin, Home, Plus, Trash2, MessageSquare, Send } from "lucide-react";
import Layout from "@/components/Layout";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth, api } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { ACTIVITY_ICONS, getCurrencySymbol } from "@/lib/constants";

export default function LeadDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const sym = getCurrencySymbol();
  const [lead, setLead] = useState<any>(null);
  const [activities, setActivities] = useState<any[]>([]);
  const [matchedProps, setMatchedProps] = useState<any[]>([]);
  const [aiResult, setAiResult] = useState<any>(null);
  const [scoring, setScoring] = useState(false);
  const [matching, setMatching] = useState(false);
  const [agents, setAgents] = useState<any[]>([]);
  const [showAddActivity, setShowAddActivity] = useState(false);
  const [newActivity, setNewActivity] = useState({ type: "note", description: "" });
  const [editStatus, setEditStatus] = useState("");
  const [cfDefs, setCfDefs] = useState<any[]>([]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [linkedDeals, setLinkedDeals] = useState<any[]>([]);
  // ── Messaging (Twilio) state ───────────────────────────────────────────────
  const [twilioStatus, setTwilioStatus] = useState({ sms_enabled: false, whatsapp_enabled: false });
  const [emailStatus, setEmailStatus] = useState({ enabled: false });
  const [allTemplates, setAllTemplates] = useState<{ sms: any[]; whatsapp: any[]; email: any[] }>({ sms: [], whatsapp: [], email: [] });
  const [msgModal, setMsgModal] = useState<{ open: boolean; channel: "sms" | "whatsapp" | "email" }>({ open: false, channel: "sms" });
  const [msgTo, setMsgTo] = useState("");
  const [msgSubject, setMsgSubject] = useState("");
  const [msgBody, setMsgBody] = useState("");
  const [sending, setSending] = useState(false);

  const fetchLead = async () => {
    try {
      const [leadRes, actRes] = await Promise.all([
        api.get(`/api/leads/${id}`),
        api.get("/api/activities", { params: { lead_id: id, limit: 50 } }),
      ]);
      setLead(leadRes.data);
      setEditStatus(leadRes.data.status);
      setActivities(actRes.data.items);
    } catch { navigate("/leads"); }
  };

  const fetchLinkedDeals = async () => {
    try {
      const res = await api.get("/api/pipeline", { params: { lead_id: id } });
      const deals = res.data.deals || [];
      // Fetch property details for deals that have a property_id
      const withProps = await Promise.all(
        deals.map(async (deal: any) => {
          if (deal.property_id) {
            try {
              const p = await api.get(`/api/properties/${deal.property_id}`);
              return { ...deal, property: p.data };
            } catch { return deal; }
          }
          return deal;
        })
      );
      setLinkedDeals(withProps);
    } catch {}
  };

  useEffect(() => {
    fetchLead();
    fetchLinkedDeals();
    api.get("/api/users/agents").then(r => setAgents(r.data.agents)).catch(() => {});
    api.get("/api/custom-fields?entity=lead").then(r => setCfDefs(r.data.fields || [])).catch(() => {});
    api.get("/api/integrations/twilio/config")
      .then(r => setTwilioStatus({ sms_enabled: r.data.sms_enabled && r.data.configured, whatsapp_enabled: r.data.whatsapp_enabled && r.data.configured }))
      .catch(() => {});
    api.get("/api/integrations/email/config")
      .then(r => setEmailStatus({ enabled: r.data.enabled && r.data.configured }))
      .catch(() => {});
    api.get("/api/integrations/twilio/templates")
      .then(r => setAllTemplates(p => ({ ...p, sms: r.data.templates?.sms || [], whatsapp: r.data.templates?.whatsapp || [] })))
      .catch(() => {});
    api.get("/api/integrations/email/templates")
      .then(r => setAllTemplates(p => ({ ...p, email: r.data.templates || [] })))
      .catch(() => {});
  }, [id, user]);

  const handleScoreLead = async () => {
    setScoring(true);
    try {
      const res = await api.post(`/api/ai/score/${id}`);
      setAiResult(res.data);
      await fetchLead();
      toast({ title: "AI Scoring complete", description: `Score: ${res.data.score}/100` });
    } catch { toast({ title: "Scoring failed", description: "Check your AI API key in Settings", variant: "destructive" }); }
    finally { setScoring(false); }
  };

  const handleMatchProperties = async () => {
    setMatching(true);
    try {
      const res = await api.post(`/api/ai/match/${id}`);
      if (res.data.matches?.length > 0) {
        const propIds = res.data.matches.map((m: any) => m.property_id);
        const propRes = await Promise.all(propIds.map((pid: string) => api.get(`/api/properties/${pid}`).catch(() => null)));
        const props = propRes.filter(Boolean).map((r: any) => r.data);
        setMatchedProps(props.map((p: any) => ({
          ...p,
          match_score: res.data.matches.find((m: any) => m.property_id === p.property_id)?.match_score,
          match_reason: res.data.matches.find((m: any) => m.property_id === p.property_id)?.reason,
        })));
      }
      toast({ title: "Property matching complete" });
    } catch { toast({ title: "Matching failed", variant: "destructive" }); }
    finally { setMatching(false); }
  };

  const handleStatusUpdate = async (status: string) => {
    setEditStatus(status);
    try {
      await api.put(`/api/leads/${id}`, { status });
      setLead((prev: any) => ({ ...prev, status }));
    } catch {}
  };

  const handleAddActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post("/api/activities", { lead_id: id, ...newActivity });
      setNewActivity({ type: "note", description: "" });
      setShowAddActivity(false);
      const res = await api.get("/api/activities", { params: { lead_id: id, limit: 50 } });
      setActivities(res.data.items);
    } catch { toast({ title: "Failed to add activity", variant: "destructive" }); }
  };

  const handleDeleteActivity = async (activityId: string) => {
    try {
      await api.delete(`/api/activities/${activityId}`);
      setActivities(prev => prev.filter(a => a.activity_id !== activityId));
    } catch { toast({ title: "Failed to delete", variant: "destructive" }); }
  };

  const fillTemplate = (body: string) =>
    body
      .replace(/{lead_name}/g, lead?.name || "")
      .replace(/{agent_name}/g, user?.name || "")
      .replace(/{company}/g, "PropNex");

  const openMsgModal = (channel: "sms" | "whatsapp" | "email") => {
    const tpls = channel === "sms" ? allTemplates.sms : channel === "whatsapp" ? allTemplates.whatsapp : allTemplates.email;
    const first = tpls[0];
    setMsgTo(channel === "email" ? (lead?.email || "") : (lead?.phone || ""));
    setMsgSubject(first?.subject ? fillTemplate(first.subject) : "");
    setMsgBody(first ? fillTemplate(first.body) : "");
    setMsgModal({ open: true, channel });
  };

  const handleSendMessage = async () => {
    if (!msgTo || !msgBody) return;
    setSending(true);
    try {
      if (msgModal.channel === "email") {
        await api.post("/api/integrations/email/send", { lead_id: id, to: msgTo, subject: msgSubject, body: msgBody });
        toast({ title: "Email sent!", description: `Sent to ${msgTo}` });
      } else {
        const endpoint = msgModal.channel === "sms"
          ? "/api/integrations/twilio/send-sms"
          : "/api/integrations/twilio/send-whatsapp";
        await api.post(endpoint, { lead_id: id, to: msgTo, body: msgBody });
        toast({ title: `${msgModal.channel === "sms" ? "SMS" : "WhatsApp"} sent!`, description: `Message delivered to ${msgTo}` });
      }
      setMsgModal(p => ({ ...p, open: false }));
      const res = await api.get("/api/activities", { params: { lead_id: id, limit: 50 } });
      setActivities(res.data.items);
    } catch (err: any) {
      toast({ title: "Send failed", description: err?.response?.data?.detail || "Error", variant: "destructive" });
    } finally { setSending(false); }
  };

  const handleDeleteLead = async () => {
    try {
      await api.delete(`/api/leads/${id}`);
      toast({ title: "Lead deleted" });
      navigate("/leads");
    } catch (err: any) {
      toast({ title: "Delete failed", description: err?.response?.data?.detail || "Error", variant: "destructive" });
    }
  };

  const handleReassign = async (agentId: string) => {
    const resolvedId = agentId === "unassigned" ? "" : agentId;
    try {
      await api.post(`/api/leads/${id}/assign`, { agent_id: resolvedId });
      setLead((prev: any) => ({ ...prev, assigned_to: resolvedId }));
      toast({ title: "Lead reassigned" });
    } catch (err: any) {
      toast({ title: "Reassign failed", description: err?.response?.data?.detail || "Error", variant: "destructive" });
    }
  };

  if (!lead) return <Layout title="Lead Detail"><div className="flex items-center justify-center h-64"><div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin" /></div></Layout>;

  const scoreColor = !lead.ai_score ? "text-muted-foreground" :
    lead.ai_score >= 80 ? "text-emerald-500" :
    lead.ai_score >= 60 ? "text-yellow-500" : "text-red-500";

  return (
    <Layout title="Lead Detail">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Back + Header */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => navigate("/leads")} data-testid="back-to-leads">
              <ArrowLeft className="w-4 h-4 mr-1" /> Leads
            </Button>
          </div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold font-heading">{lead.name}</h1>
                <StatusBadge status={lead.status} />
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <Select value={editStatus} onValueChange={handleStatusUpdate}>
                <SelectTrigger className="w-36 sm:w-40" data-testid="lead-status-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["new", "contacted", "qualified", "negotiating", "won", "lost"].map(s => (
                    <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {user?.role !== "agent" && (
                <Button size="sm" variant="destructive" onClick={() => setShowDeleteConfirm(true)} data-testid="delete-lead-btn">
                  <Trash2 className="w-4 h-4 mr-1" /> Delete
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Info */}
          <div className="space-y-4">
            <Card className="p-5">
              <h3 className="font-bold font-heading mb-4">Contact Info</h3>
              <div className="space-y-3">
                {lead.email && <div className="flex items-center gap-2 text-sm"><Mail className="w-4 h-4 text-muted-foreground" />{lead.email}</div>}
                {lead.phone && <div className="flex items-center gap-2 text-sm"><Phone className="w-4 h-4 text-muted-foreground" />{lead.phone}</div>}
                {lead.preferred_location && <div className="flex items-center gap-2 text-sm"><MapPin className="w-4 h-4 text-muted-foreground" />{lead.preferred_location}</div>}
                <div className="flex items-center gap-2 text-sm capitalize"><span className="text-muted-foreground">Source:</span> {lead.source?.replace("_", " ")}</div>
                <div className="flex items-center gap-2 text-sm capitalize"><span className="text-muted-foreground">Assigned:</span>
                  {user?.role !== "agent" ? (
                    <Select value={lead.assigned_to || "unassigned"} onValueChange={v => handleReassign(v === "unassigned" ? "" : v)}>
                      <SelectTrigger className="h-7 text-xs w-36 border-dashed" data-testid="reassign-select">
                        <SelectValue placeholder="Unassigned" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unassigned">Unassigned</SelectItem>
                        {agents.map((a: any) => (
                          <SelectItem key={a.user_id} value={a.user_id}>{a.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <span>{agents.find((a: any) => a.user_id === lead.assigned_to)?.name || "Unassigned"}</span>
                  )}
                </div>
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="font-bold font-heading mb-4">Preferences</h3>
              <div className="space-y-2 text-sm">
                {(lead.budget_min || lead.budget_max) && (
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 text-muted-foreground font-bold">{sym}</span>
                    {sym}{(lead.budget_min / 1000).toFixed(0)}K – {sym}{(lead.budget_max / 1000).toFixed(0)}K
                  </div>
                )}
                {lead.preferred_type && <div className="flex items-center gap-2"><Home className="w-4 h-4 text-muted-foreground" /><span className="capitalize">{lead.preferred_type}</span></div>}
                {lead.preferred_bedrooms && <div className="flex items-center gap-2"><span className="text-muted-foreground">Bedrooms:</span> {lead.preferred_bedrooms}+</div>}
                {lead.notes && <div className="mt-2 text-muted-foreground text-xs bg-muted/50 rounded p-2">{lead.notes}</div>}
              </div>
            </Card>

            {/* Custom Fields Card */}
            {cfDefs.length > 0 && lead.custom_fields && Object.keys(lead.custom_fields).length > 0 && (
              <Card className="p-5" data-testid="lead-custom-fields">
                <h3 className="font-bold font-heading mb-3">Custom Data</h3>
                <div className="space-y-2">
                  {cfDefs.filter(f => lead.custom_fields?.[f.key] !== undefined && lead.custom_fields?.[f.key] !== "").map(f => (
                    <div key={f.field_id} className="flex items-start justify-between text-sm gap-2">
                      <span className="text-muted-foreground flex-shrink-0">{f.label}:</span>
                      <span className="font-medium text-right break-all">
                        {f.type === "checkbox" ? (lead.custom_fields[f.key] ? "Yes" : "No") : String(lead.custom_fields[f.key])}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* AI Score Card */}
            <Card className="p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold font-heading flex items-center gap-2">
                  <Brain className="w-4 h-4 text-accent" /> AI Score
                </h3>
                <Button size="sm" variant="outline" onClick={handleScoreLead} disabled={scoring} data-testid="score-lead-btn" className="text-xs">
                  {scoring ? "Scoring..." : "Refresh"}
                </Button>
              </div>
              {/* Grade + Score */}
              <div className="flex items-end gap-3 mb-2">
                {(lead.ai_grade || aiResult?.grade) ? (
                  <div className={`text-6xl font-black font-heading leading-none ${
                    (lead.ai_grade || aiResult?.grade) === "A" ? "text-emerald-500" :
                    (lead.ai_grade || aiResult?.grade) === "B" ? "text-yellow-500" :
                    (lead.ai_grade || aiResult?.grade) === "C" ? "text-orange-500" : "text-red-500"
                  }`} data-testid="ai-grade">
                    {lead.ai_grade || aiResult?.grade}
                  </div>
                ) : (
                  <div className="text-5xl font-black font-heading text-muted-foreground">—</div>
                )}
                {lead.ai_score != null && (
                  <div className={`text-2xl font-bold mb-1 ${scoreColor}`}>{lead.ai_score}<span className="text-sm font-normal text-muted-foreground">/100</span></div>
                )}
              </div>
              {(aiResult?.summary || lead.ai_summary) && (
                <p className="text-xs text-muted-foreground mb-2">{aiResult?.summary || lead.ai_summary}</p>
              )}
              {(aiResult?.reasoning) && (
                <p className="text-xs text-muted-foreground">{aiResult.reasoning}</p>
              )}
              {(aiResult?.next_action) && (
                <div className="mt-2 text-xs bg-accent/10 text-accent px-2 py-1 rounded font-medium capitalize">
                  Next: {aiResult.next_action?.replace(/_/g, " ")}
                </div>
              )}
            </Card>
          </div>

          {/* Right Column - Activities + Properties */}
          <div className="lg:col-span-2 space-y-4">
            {/* Activities / Communication Log */}
            <Card className="p-5">
              <div className="flex items-start justify-between mb-4 gap-3">
                <h3 className="font-bold font-heading">Communication Log</h3>
                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  {twilioStatus.sms_enabled && (
                    <Button size="sm" variant="outline" onClick={() => openMsgModal("sms")} className="h-8 text-xs border-blue-300 text-blue-600 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-400 dark:hover:bg-blue-950" data-testid="send-sms-btn">
                      <MessageSquare className="w-3 h-3 mr-1" /> SMS
                    </Button>
                  )}
                  {twilioStatus.whatsapp_enabled && (
                    <Button size="sm" variant="outline" onClick={() => openMsgModal("whatsapp")} className="h-8 text-xs border-emerald-300 text-emerald-600 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-950" data-testid="send-whatsapp-btn">
                      <MessageSquare className="w-3 h-3 mr-1" /> WA
                    </Button>
                  )}
                  {emailStatus.enabled && (
                    <Button size="sm" variant="outline" onClick={() => openMsgModal("email")} className="h-8 text-xs border-purple-300 text-purple-600 hover:bg-purple-50 dark:border-purple-800 dark:text-purple-400 dark:hover:bg-purple-950" data-testid="send-email-btn">
                      <Send className="w-3 h-3 mr-1" /> Email
                    </Button>
                  )}
                  <Button size="sm" className="bg-accent hover:bg-accent/90 text-white h-8 text-xs" onClick={() => setShowAddActivity(true)} data-testid="add-activity-btn">
                    <Plus className="w-3 h-3 mr-1" /> Log
                  </Button>
                </div>
              </div>
              <div className="space-y-3 max-h-80 overflow-y-auto">
                {activities.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">No activities yet. Log the first contact!</p>
                ) : activities.map(act => (
                  <div key={act.activity_id} className="flex gap-3 group">
                    <span className="text-xl flex-shrink-0">{ACTIVITY_ICONS[act.type] || "📋"}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm">{act.description}</p>
                      <p className="text-xs text-muted-foreground capitalize">{act.type} • {new Date(act.created_at).toLocaleDateString()}</p>
                    </div>
                    <button
                      onClick={() => handleDeleteActivity(act.activity_id)}
                      className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </Card>

            {/* Matched Properties */}
            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold font-heading flex items-center gap-2">
                  <Home className="w-4 h-4 text-accent" /> Property Matches
                </h3>
                <Button size="sm" variant="outline" onClick={handleMatchProperties} disabled={matching} data-testid="match-properties-btn" className="text-xs">
                  {matching ? "Matching..." : "AI Match"}
                </Button>
              </div>
              {matchedProps.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">Click "AI Match" to find the best properties for this lead</p>
              ) : (
                <div className="space-y-3">
                  {matchedProps.map(prop => (
                    <div
                      key={prop.property_id}
                      className="flex items-center gap-3 p-3 border border-border rounded-lg hover:bg-muted/30 cursor-pointer transition-colors"
                      onClick={() => navigate(`/properties/${prop.property_id}`)}
                    >
                      <img src={prop.images?.[0] || ""} alt="" className="w-14 h-12 rounded object-cover flex-shrink-0 bg-muted" />
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm truncate">{prop.title}</p>
                        <p className="text-xs text-muted-foreground">{prop.city} • {prop.price >= 1000000 ? `${sym}${(prop.price / 1000000).toFixed(2)}M` : `${sym}${(prop.price / 1000).toFixed(0)}K`}</p>
                        {prop.match_reason && <p className="text-xs text-muted-foreground truncate">{prop.match_reason}</p>}
                      </div>
                      <div className="text-emerald-500 font-bold text-sm flex-shrink-0">{prop.match_score}%</div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Linked Properties (Pipeline Deals) */}
            <Card className="p-5" data-testid="linked-properties-card">
              <h3 className="font-bold font-heading flex items-center gap-2 mb-4">
                <Home className="w-4 h-4 text-muted-foreground" /> Linked Properties
              </h3>
              {linkedDeals.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No pipeline deals linked to this lead yet</p>
              ) : (
                <div className="space-y-3">
                  {linkedDeals.map(deal => (
                    <div
                      key={deal.deal_id}
                      className="flex items-center gap-3 p-3 border border-border rounded-lg hover:bg-muted/30 transition-colors"
                    >
                      {deal.property ? (
                        <>
                          <img src={deal.property.images?.[0] || ""} alt="" className="w-14 h-12 rounded object-cover flex-shrink-0 bg-muted" />
                          <div
                            className="flex-1 min-w-0 cursor-pointer"
                            onClick={() => navigate(`/properties/${deal.property.property_id}`)}
                          >
                            <p className="font-semibold text-sm truncate">{deal.property.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {deal.property.city} • {deal.property.price >= 1000000
                                ? `${sym}${(deal.property.price / 1000000).toFixed(2)}M`
                                : `${sym}${(deal.property.price / 1000).toFixed(0)}K`}
                            </p>
                          </div>
                        </>
                      ) : (
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm truncate">{deal.title}</p>
                          <p className="text-xs text-muted-foreground">No property linked</p>
                        </div>
                      )}
                      <span className="text-xs px-2 py-1 rounded-full bg-muted capitalize flex-shrink-0">{deal.stage}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>

      {/* Send SMS / WhatsApp / Email Modal */}
      <Dialog open={msgModal.open} onOpenChange={open => setMsgModal(p => ({ ...p, open }))}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-accent" />
              Send {msgModal.channel === "sms" ? "SMS" : msgModal.channel === "whatsapp" ? "WhatsApp" : "Email"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">{msgModal.channel === "email" ? "To (email address)" : "To (phone number)"}</label>
              <Input
                value={msgTo}
                onChange={e => setMsgTo(e.target.value)}
                placeholder={msgModal.channel === "email" ? "lead@email.com" : "+12025551234"}
                data-testid="msg-to-input"
              />
              {msgModal.channel !== "email" && <p className="text-xs text-muted-foreground">E.164 format required (e.g. +12025551234)</p>}
            </div>
            {msgModal.channel === "email" && (
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Subject</label>
                <Input
                  value={msgSubject}
                  onChange={e => setMsgSubject(e.target.value)}
                  placeholder="Email subject..."
                  data-testid="msg-subject-input"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Quick Templates</label>
              <div className="flex flex-wrap gap-2">
                {(msgModal.channel === "sms" ? allTemplates.sms : msgModal.channel === "whatsapp" ? allTemplates.whatsapp : allTemplates.email).map((t: any) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setMsgBody(fillTemplate(t.body));
                      if (t.subject) setMsgSubject(fillTemplate(t.subject));
                    }}
                    className="text-xs px-2.5 py-1.5 rounded-full bg-muted hover:bg-accent/10 hover:text-accent border border-border transition-colors font-medium"
                    data-testid={`template-btn-${t.id}`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Message</label>
              <textarea
                className="w-full border border-input rounded-md p-3 text-sm bg-transparent min-h-28 resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="Type your message or pick a template above..."
                value={msgBody}
                onChange={e => setMsgBody(e.target.value)}
                data-testid="msg-body-textarea"
              />
              <p className="text-xs text-muted-foreground text-right" data-testid="char-count">{msgBody.length} chars</p>
            </div>
            <Button
              className="w-full bg-accent hover:bg-accent/90 text-white"
              onClick={handleSendMessage}
              disabled={sending || !msgTo || !msgBody || (msgModal.channel === "email" && !msgSubject)}
              data-testid="send-message-btn"
            >
              {sending
                ? <><span className="w-4 h-4 mr-1.5 border-2 border-white border-t-transparent rounded-full animate-spin inline-block" />Sending...</>
                : <><Send className="w-4 h-4 mr-1.5" />Send {msgModal.channel === "sms" ? "SMS" : msgModal.channel === "whatsapp" ? "WhatsApp" : "Email"}</>
              }
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Activity Modal */}
      <Dialog open={showAddActivity} onOpenChange={setShowAddActivity}>
        <DialogContent>
          <DialogHeader><DialogTitle>Log Activity</DialogTitle></DialogHeader>
          <form onSubmit={handleAddActivity} className="space-y-4 pt-2">
            <Select value={newActivity.type} onValueChange={v => setNewActivity(f => ({ ...f, type: v }))}>
              <SelectTrigger data-testid="activity-type-select"><SelectValue /></SelectTrigger>
              <SelectContent>
                {["call", "email", "meeting", "note", "sms"].map(t => (
                  <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <textarea
              className="w-full border border-input rounded-md p-3 text-sm bg-transparent min-h-24 resize-none focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="Describe what happened..."
              value={newActivity.description}
              onChange={e => setNewActivity(f => ({ ...f, description: e.target.value }))}
              required
              data-testid="activity-description"
            />
            <Button type="submit" className="w-full bg-accent hover:bg-accent/90 text-white" data-testid="save-activity-btn">
              Save Activity
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Delete Lead</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground py-2">Are you sure? This cannot be undone.</p>
          <div className="flex gap-3 justify-end pt-2">
            <Button variant="outline" onClick={() => setShowDeleteConfirm(false)} data-testid="cancel-delete-lead-btn">Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteLead} data-testid="confirm-delete-lead-btn">Delete</Button>
          </div>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
