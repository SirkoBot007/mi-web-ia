// Leads list page with filters, search, bulk actions, and CSV import
import React, { useEffect, useState, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Plus, Search, Filter, Upload, Users, ChevronLeft, ChevronRight, X, MoreHorizontal } from "lucide-react";
import Papa from "papaparse";
import Layout from "@/components/Layout";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth, api } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { toTitleCase, getCurrencySymbol } from "@/lib/constants";

function renderCFInput(field: any, values: Record<string, any>, setValues: (v: Record<string, any>) => void) {
  const val = values[field.key] ?? "";
  const set = (v: any) => setValues({ ...values, [field.key]: v });
  if (field.type === "dropdown") return (
    <select value={val} onChange={e => set(e.target.value)} required={field.required}
      className="w-full h-8 px-2 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring">
      <option value="">Select...</option>
      {(field.options || []).map((o: string) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
  if (field.type === "checkbox") return (
    <div className="flex items-center gap-2 h-8">
      <input type="checkbox" id={`cf-${field.key}`} checked={!!val} onChange={e => set(e.target.checked)} className="w-4 h-4 rounded" />
      <label htmlFor={`cf-${field.key}`} className="text-sm text-muted-foreground">{field.placeholder || "Check to enable"}</label>
    </div>
  );
  if (field.type === "longtext") return (
    <textarea value={val} onChange={e => set(e.target.value)} placeholder={field.placeholder}
      required={field.required} rows={3}
      className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background resize-none focus:outline-none focus:ring-2 focus:ring-ring" />
  );
  const typeMap: Record<string, string> = { number: "number", date: "date", email: "email", url: "url", phone: "tel" };
  return <input type={typeMap[field.type] || "text"} value={val} onChange={e => set(e.target.value)}
    placeholder={field.placeholder} required={field.required}
    className="w-full h-8 px-3 text-sm rounded-md border border-input bg-background focus:outline-none focus:ring-2 focus:ring-ring" />;
}

const DEFAULT_SOURCES = ["website", "referral", "social", "cold_call", "csv_import", "public_form"];

const AI_SCORE_COLOR = (score: number) =>
  score >= 80 ? "text-emerald-500 font-bold" :
  score >= 60 ? "text-yellow-500 font-bold" : "text-red-500 font-bold";

export default function Leads() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useTranslation();
  const sym = getCurrencySymbol();
  const fileRef = useRef<HTMLInputElement>(null);

  const [leads, setLeads] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [agents, setAgents] = useState<any[]>([]);
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [assignAgentId, setAssignAgentId] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [newLead, setNewLead] = useState({ name: "", email: "", phone: "", source: "website", status: "new", budget_min: "", budget_max: "", notes: "" });
  const [customFieldDefs, setCustomFieldDefs] = useState<any[]>([]);
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>({});
  const [sources, setSources] = useState<string[]>(DEFAULT_SOURCES);

  const LIMIT = 15;
  const canManage = user?.role !== "agent";

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = { page, limit: LIMIT };
      if (search) params.search = search;
      if (statusFilter !== "all") params.status = statusFilter;
      if (sourceFilter !== "all") params.source = sourceFilter;
      const res = await api.get("/api/leads", { params });
      setLeads(res.data.items);
      setTotal(res.data.total);
    } catch { toast({ title: t("common.error"), description: t("leads.failed_load"), variant: "destructive" }); }
    finally { setLoading(false); }
  }, [page, search, statusFilter, sourceFilter, user]);

  useEffect(() => { fetchLeads(); }, [user, page, statusFilter, sourceFilter]);
  useEffect(() => { const t = setTimeout(fetchLeads, 300); return () => clearTimeout(t); }, [search]);
  useEffect(() => { if (canManage) api.get("/api/users/agents").then(r => setAgents(r.data.agents)).catch(() => {}); }, [canManage]);
  useEffect(() => { api.get("/api/custom-fields?entity=lead").then(r => setCustomFieldDefs(r.data.fields || [])).catch(() => {}); }, []);
  useEffect(() => {
    api.get("/api/workspace/config/lead_sources")
      .then(r => { if (Array.isArray(r.data?.value) && r.data.value.length > 0) setSources(r.data.value); })
      .catch(() => {});
  }, []);

  const toggleSelect = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };
  const toggleAll = () => setSelected(leads.length === selected.size ? new Set() : new Set(leads.map(l => l.lead_id)));

  const handleBulkAssign = async () => {
    if (!assignAgentId) return;
    try {
      await api.post("/api/leads/bulk-assign", { lead_ids: Array.from(selected), agent_id: assignAgentId });
      toast({ title: t("common.success"), description: t("leads.assigned_success", { count: selected.size }) });
      setSelected(new Set()); setShowAssignDialog(false);
      fetchLeads();
    } catch { toast({ title: t("common.error"), description: t("leads.assignment_failed"), variant: "destructive" }); }
  };

  const handleRoundRobin = async () => {
    const agentIds = agents.filter(a => a.role === "agent").map((a: any) => a.user_id);
    if (!agentIds.length) return;
    try {
      await api.post("/api/leads/round-robin-assign", { lead_ids: Array.from(selected), agent_ids: agentIds });
      toast({ title: t("common.success"), description: t("leads.round_robin_success") });
      setSelected(new Set()); fetchLeads();
    } catch { toast({ title: "Error", description: "Assignment failed", variant: "destructive" }); }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await api.post("/api/leads/import", formData, { headers: { "Content-Type": "multipart/form-data" } });
      toast({ title: "Import complete", description: `${res.data.created} leads imported` });
      fetchLeads();
    } catch { toast({ title: t("leads.import_failed"), variant: "destructive" }); }
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleAddLead = async (e: React.FormEvent) => {
    e.preventDefault();

    // Frontend validation
    if (!newLead.name.trim()) {
      toast({ title: "Validation Error", description: "Name is required", variant: "destructive" });
      return;
    }
    if (newLead.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newLead.email)) {
      toast({ title: "Validation Error", description: "Invalid email address", variant: "destructive" });
      return;
    }
    if (newLead.phone) {
      const cleaned = newLead.phone.replace(/[\s\-\(\)]/g, "");
      if (!/^\+[0-9]{7,15}$/.test(cleaned)) {
        toast({ title: "Validation Error", description: "Phone must include country code (e.g. +919876543210)", variant: "destructive" });
        return;
      }
    }

    try {
      const body: any = { ...newLead };
      if (!body.email) delete body.email;
      if (!body.phone) delete body.phone;
      if (!body.notes) delete body.notes;
      if (body.budget_min) body.budget_min = parseFloat(body.budget_min);
      else delete body.budget_min;
      if (body.budget_max) body.budget_max = parseFloat(body.budget_max);
      else delete body.budget_max;
      if (Object.keys(customFieldValues).length > 0) body.custom_fields = customFieldValues;
      await api.post("/api/leads", body);
      toast({ title: t("leads.lead_created") });
      setShowAddModal(false);
      setNewLead({ name: "", email: "", phone: "", source: "website", status: "new", budget_min: "", budget_max: "", notes: "" });
      setCustomFieldValues({});
      fetchLeads();
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      const msg = Array.isArray(detail) ? detail.map((d: any) => d.msg).join(", ") : detail || "Failed to create lead";
      toast({ title: "Error", description: msg, variant: "destructive" });
    }
  };

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <Layout title={t("leads.title")}>
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="space-y-2 sm:space-y-0">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search leads..."
                className="pl-9"
                value={search}
                onChange={e => setSearch(e.target.value)}
                data-testid="leads-search"
              />
            </div>
            <Button size="sm" className="bg-accent hover:bg-accent/90 text-white flex-shrink-0 sm:hidden" onClick={() => setShowAddModal(true)} data-testid="add-lead-btn-mobile">
              <Plus className="w-4 h-4" />
            </Button>          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-32 sm:w-36 flex-shrink-0" data-testid="leads-status-filter">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("leads.all_status")}</SelectItem>
                {["new", "contacted", "qualified", "negotiating", "won", "lost"].map(s => (
                  <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={sourceFilter} onValueChange={setSourceFilter}>
              <SelectTrigger className="w-32 sm:w-36 flex-shrink-0" data-testid="leads-source-filter">
                <SelectValue placeholder="Source" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("leads.all_sources")}</SelectItem>
                {sources.map(s => (
                  <SelectItem key={s} value={s}>{toTitleCase(s)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="hidden sm:flex items-center gap-2 ml-auto">
              {canManage && (
                <>
                  <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={handleImport} data-testid="csv-import-input" />
                  <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()} data-testid="csv-import-btn">
                    <Upload className="w-4 h-4 mr-1.5" /> {t("leads.import_csv")}
                  </Button>
                </>
              )}
              <Button size="sm" className="bg-accent hover:bg-accent/90 text-white" onClick={() => setShowAddModal(true)} data-testid="add-lead-btn">
                <Plus className="w-4 h-4 mr-1.5" /> {t("leads.add_lead")}
              </Button>
            </div>
          </div>
        </div>

        {/* Bulk Actions */}
        {selected.size > 0 && canManage && (
          <div className="flex items-center gap-3 bg-accent/10 border border-accent/20 rounded-lg px-4 py-2.5">
            <span className="text-sm font-medium text-accent">{selected.size} selected</span>
            <Button size="sm" variant="outline" onClick={() => setShowAssignDialog(true)} data-testid="bulk-assign-btn">Assign</Button>
            <Button size="sm" variant="outline" onClick={handleRoundRobin} data-testid="round-robin-btn">Round Robin</Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        )}

        {/* Table */}
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/30">
                <tr>
                  {canManage && (
                    <th className="w-10 px-4 py-3">
                      <input type="checkbox" checked={selected.size === leads.length && leads.length > 0} onChange={toggleAll} className="rounded" data-testid="select-all-checkbox" />
                    </th>
                  )}
                  <th className="px-4 py-3 text-left font-semibold text-muted-foreground">{t("leads.name")}</th>
                  <th className="px-4 py-3 text-left font-semibold text-muted-foreground hidden md:table-cell">{t("leads.contact")}</th>
                  <th className="px-4 py-3 text-left font-semibold text-muted-foreground">{t("leads.status")}</th>
                  <th className="px-4 py-3 text-left font-semibold text-muted-foreground hidden lg:table-cell">{t("leads.source")}</th>
                  <th className="px-4 py-3 text-left font-semibold text-muted-foreground hidden xl:table-cell">{t("leads.budget")}</th>
                  <th className="px-4 py-3 text-left font-semibold text-muted-foreground">{t("leads.ai_score")}</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  [...Array(5)].map((_, i) => (
                    <tr key={i}><td colSpan={8} className="px-4 py-3"><div className="h-5 bg-muted animate-pulse rounded" /></td></tr>
                  ))
                ) : leads.length === 0 ? (
                  <tr><td colSpan={8} className="px-4 py-12 text-center text-muted-foreground">
                    <Users className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    No leads found
                  </td></tr>
                ) : leads.map(lead => (
                  <tr key={lead.lead_id} className="hover:bg-muted/30 cursor-pointer" onClick={() => navigate(`/leads/${lead.lead_id}`)} data-testid={`lead-row-${lead.lead_id}`}>
                    {canManage && (
                      <td className="px-4 py-3" onClick={e => { e.stopPropagation(); toggleSelect(lead.lead_id); }}>
                        <input type="checkbox" checked={selected.has(lead.lead_id)} readOnly className="rounded" />
                      </td>
                    )}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-accent/10 flex items-center justify-center text-accent font-bold text-xs flex-shrink-0">
                          {lead.name[0]}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold truncate max-w-[120px] sm:max-w-none">{lead.name}</p>
                          {lead.phone && <p className="text-xs text-muted-foreground md:hidden truncate">{lead.phone}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-muted-foreground">
                      <div>{lead.email || "—"}</div>
                      <div className="text-xs">{lead.phone || ""}</div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={lead.status} />
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell text-muted-foreground">
                      {lead.source ? toTitleCase(lead.source) : ""}
                    </td>
                    <td className="px-4 py-3 hidden xl:table-cell text-muted-foreground text-xs">
                      {lead.budget_min || lead.budget_max
                        ? `${sym}${(lead.budget_min / 1000).toFixed(0)}K – ${sym}${(lead.budget_max / 1000).toFixed(0)}K`
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      {lead.ai_score !== null && lead.ai_score !== undefined
                        ? <span className={AI_SCORE_COLOR(lead.ai_score)}>{lead.ai_score}</span>
                        : <span className="text-muted-foreground text-xs">—</span>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <MoreHorizontal className="w-4 h-4 text-muted-foreground" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border">
              <span className="text-sm text-muted-foreground">
                {(page - 1) * LIMIT + 1}–{Math.min(page * LIMIT, total)} {t("common.of")} {total}
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)} data-testid="prev-page">
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button variant="outline" size="sm" disabled={page === totalPages} onClick={() => setPage(p => p + 1)} data-testid="next-page">
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Assign Dialog */}
      <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t("leads.assign_leads", { count: selected.size })}</DialogTitle></DialogHeader>
          <div className="space-y-4 pt-2">
            <Select value={assignAgentId} onValueChange={setAssignAgentId}>
              <SelectTrigger data-testid="assign-agent-select"><SelectValue placeholder={t("leads.select_agent")} /></SelectTrigger>
              <SelectContent>
                {agents.map((a: any) => <SelectItem key={a.user_id} value={a.user_id}>{a.name} ({a.role})</SelectItem>)}
              </SelectContent>
            </Select>
            <Button className="w-full bg-accent hover:bg-accent/90 text-white" onClick={handleBulkAssign} data-testid="confirm-assign-btn">
              {t("leads.confirm_assign")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Lead Modal */}
      <Dialog open={showAddModal} onOpenChange={v => { setShowAddModal(v); if (!v) setCustomFieldValues({}); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Add New Lead</DialogTitle></DialogHeader>
          <form onSubmit={handleAddLead} className="space-y-4 pt-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <Input placeholder={t("leads.full_name")} value={newLead.name} onChange={e => setNewLead(f => ({ ...f, name: e.target.value }))} required data-testid="new-lead-name" />
              </div>
              <Input placeholder="Email" type="email" value={newLead.email} onChange={e => setNewLead(f => ({ ...f, email: e.target.value }))} data-testid="new-lead-email" />
              <Input placeholder={t("leads.phone_placeholder")} value={newLead.phone}
                onChange={e => setNewLead(f => ({ ...f, phone: e.target.value }))}
                onFocus={e => { if (!e.target.value) setNewLead(f => ({ ...f, phone: "+1 " })); }}
                data-testid="new-lead-phone" />
              <Input placeholder="Min Budget" type="number" value={newLead.budget_min} onChange={e => setNewLead(f => ({ ...f, budget_min: e.target.value }))} />
              <Input placeholder="Max Budget" type="number" value={newLead.budget_max} onChange={e => setNewLead(f => ({ ...f, budget_max: e.target.value }))} />
              <Select value={newLead.source} onValueChange={v => setNewLead(f => ({ ...f, source: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {sources.map(s => <SelectItem key={s} value={s}>{toTitleCase(s)}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={newLead.status} onValueChange={v => setNewLead(f => ({ ...f, status: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["new", "contacted", "qualified"].map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
              <div className="col-span-2">
                <Input placeholder={t("leads.notes")} value={newLead.notes} onChange={e => setNewLead(f => ({ ...f, notes: e.target.value }))} />
              </div>
            </div>
            {customFieldDefs.length > 0 && (
              <div className="border-t border-border pt-3 space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{t("leads.custom_fields")}</p>
                {customFieldDefs.map(field => (
                  <div key={field.field_id} className="space-y-1" data-testid={`cf-input-${field.key}`}>
                    <Label className="text-xs font-medium">{field.label}{field.required && <span className="text-destructive ml-0.5">*</span>}</Label>
                    {renderCFInput(field, customFieldValues, setCustomFieldValues)}
                  </div>
                ))}
              </div>
            )}
            <Button type="submit" className="w-full bg-accent hover:bg-accent/90 text-white" data-testid="save-lead-btn">{t("leads.save_lead")}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}


