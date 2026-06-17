// Deal Pipeline — Kanban board with drag-and-drop via @dnd-kit
import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { Plus, DollarSign, Trash2 } from "lucide-react";
import Layout from "@/components/Layout";
import { useAuth, api } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { getCurrencySymbol } from "@/lib/constants";

const DEFAULT_STAGES = [
  { key: "inquiry", label: "Inquiry", color: "bg-blue-500", light: "bg-blue-50 border-blue-200 dark:bg-blue-950/20 dark:border-blue-800" },
  { key: "viewing", label: "Viewing", color: "bg-purple-500", light: "bg-purple-50 border-purple-200 dark:bg-purple-950/20 dark:border-purple-800" },
  { key: "offer", label: "Offer", color: "bg-yellow-500", light: "bg-yellow-50 border-yellow-200 dark:bg-yellow-950/20 dark:border-yellow-800" },
  { key: "negotiation", label: "Negotiation", color: "bg-orange-500", light: "bg-orange-50 border-orange-200 dark:bg-orange-950/20 dark:border-orange-800" },
  { key: "contract", label: "Contract", color: "bg-emerald-500", light: "bg-emerald-50 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800" },
  { key: "closed_won", label: "Closed Won", color: "bg-green-600", light: "bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-800" },
  { key: "closed_lost", label: "Closed Lost", color: "bg-red-500", light: "bg-red-50 border-red-200 dark:bg-red-950/20 dark:border-red-800" },
];

const COLOR_MAP: Record<string, { color: string; light: string }> = {
  "#6366f1": { color: "bg-indigo-500", light: "bg-indigo-50 border-indigo-200 dark:bg-indigo-950/20 dark:border-indigo-800" },
  "#3b82f6": { color: "bg-blue-500", light: "bg-blue-50 border-blue-200 dark:bg-blue-950/20 dark:border-blue-800" },
  "#06b6d4": { color: "bg-cyan-500", light: "bg-cyan-50 border-cyan-200 dark:bg-cyan-950/20 dark:border-cyan-800" },
  "#10b981": { color: "bg-emerald-500", light: "bg-emerald-50 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800" },
  "#22c55e": { color: "bg-green-500", light: "bg-green-50 border-green-200 dark:bg-green-950/20 dark:border-green-800" },
  "#f59e0b": { color: "bg-amber-500", light: "bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-800" },
  "#f97316": { color: "bg-orange-500", light: "bg-orange-50 border-orange-200 dark:bg-orange-950/20 dark:border-orange-800" },
  "#ef4444": { color: "bg-red-500", light: "bg-red-50 border-red-200 dark:bg-red-950/20 dark:border-red-800" },
  "#8b5cf6": { color: "bg-purple-500", light: "bg-purple-50 border-purple-200 dark:bg-purple-950/20 dark:border-purple-800" },
  "#ec4899": { color: "bg-pink-500", light: "bg-pink-50 border-pink-200 dark:bg-pink-950/20 dark:border-pink-800" },
  "#64748b": { color: "bg-slate-500", light: "bg-slate-50 border-slate-200 dark:bg-slate-950/20 dark:border-slate-800" },
};
const COLOR_ROTATION = Object.values(COLOR_MAP);

function buildStagesFromConfig(ws: { name: string; color: string }[]): typeof DEFAULT_STAGES {
  return ws.map((s, i) => {
    const key = s.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || `stage_${i}`;
    const { color, light } = COLOR_MAP[(s.color || "").toLowerCase()] || COLOR_ROTATION[i % COLOR_ROTATION.length];
    return { key, label: s.name, color, light };
  });
}

// ── Deal Card ────────────────────────────────────────────────────────────────
function DealCard({ deal, onDelete, stageMap, sym, isDragging = false }: { deal: any; onDelete: (id: string) => void; stageMap: Record<string, any>; sym: string; isDragging?: boolean }) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({ id: deal.deal_id });
  const stage = stageMap[deal.stage];
  const style = transform ? { transform: CSS.Translate.toString(transform) } : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={`bg-card border border-border rounded-lg p-3 cursor-grab active:cursor-grabbing select-none transition-shadow group
        ${isDragging ? "opacity-50 shadow-2xl ring-2 ring-accent/40" : "hover:shadow-md"}`}
      data-testid={`deal-card-${deal.deal_id}`}
    >
      <p className="font-semibold text-xs leading-tight mb-1.5 line-clamp-2">{deal.title}</p>
      {deal.value != null && (
        <p className="text-xs font-bold text-accent">
          {deal.value >= 1000000 ? `${sym}${(deal.value / 1000000).toFixed(1)}M` : `${sym}${(deal.value / 1000).toFixed(0)}K`}
        </p>
      )}
      {deal.probability != null && (
        <p className="text-xs text-muted-foreground mt-0.5">{deal.probability}% close rate</p>
      )}
      {deal.notes && <p className="text-xs text-muted-foreground truncate mt-1">{deal.notes}</p>}
      <div className="mt-2 pt-2 border-t border-border flex items-center justify-between">
        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${stage?.light || ""}`}>
          {stage?.label}
        </span>
        <button
          onPointerDown={e => e.stopPropagation()}
          onClick={e => { e.stopPropagation(); onDelete(deal.deal_id); }}
          className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity"
          data-testid={`delete-deal-${deal.deal_id}`}
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
}

// Overlay card (shown while dragging — no transform)
function DealCardOverlay({ deal, stageMap, sym }: { deal: any; stageMap: Record<string, any>; sym: string }) {
  const stage = stageMap[deal.stage];
  return (
    <div className="bg-card border border-border rounded-lg p-3 shadow-2xl ring-2 ring-accent/40 w-60 rotate-2 opacity-90">
      <p className="font-semibold text-xs leading-tight mb-1.5 line-clamp-2">{deal.title}</p>
      {deal.value != null && (
        <p className="text-xs font-bold text-accent">
          {deal.value >= 1000000 ? `${sym}${(deal.value / 1000000).toFixed(1)}M` : `${sym}${(deal.value / 1000).toFixed(0)}K`}
        </p>
      )}
    </div>
  );
}

// ── Column ───────────────────────────────────────────────────────────────────
function KanbanColumn({ stage, deals, onDelete, stageMap, sym }: { stage: typeof DEFAULT_STAGES[0]; deals: any[]; onDelete: (id: string) => void; stageMap: Record<string, any>; sym: string }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.key });
  const stageValue = deals.reduce((s, d) => s + (d.value || 0), 0);

  return (
    <div className="flex-shrink-0 w-56 sm:w-60" data-testid={`column-${stage.key}`}>
      {/* Header */}
      <div className="flex items-center gap-2 mb-3">
        <div className={`w-2.5 h-2.5 rounded-full ${stage.color}`} />
        <span className="font-semibold text-sm truncate">{stage.label}</span>
        <span className="ml-auto text-xs bg-muted text-muted-foreground px-1.5 py-0.5 rounded-full flex-shrink-0">{deals.length}</span>
      </div>
      {stageValue > 0 && (
        <p className="text-xs text-muted-foreground mb-2">
          {stageValue >= 1000000 ? `${sym}${(stageValue / 1000000).toFixed(1)}M` : `${sym}${(stageValue / 1000).toFixed(0)}K`}
        </p>
      )}

      {/* Drop zone */}
      <div
        ref={setNodeRef}
        className={`space-y-2 min-h-24 rounded-xl transition-all p-1 -m-1 ${isOver ? "bg-accent/10 ring-1 ring-accent/30" : ""}`}
      >
        {deals.map(deal => (
          <DealCard key={deal.deal_id} deal={deal} onDelete={onDelete} stageMap={stageMap} sym={sym} />
        ))}
        {deals.length === 0 && (
          <div className={`border-2 border-dashed rounded-lg h-16 flex items-center justify-center text-xs text-muted-foreground transition-colors ${isOver ? "border-accent/50 bg-accent/5" : "border-border"}`}>
            Drop here
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main ─────────────────────────────────────────────────────────────────────
export default function Pipeline() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t } = useTranslation();
  const sym = getCurrencySymbol();
  const [stages, setStages] = useState<typeof DEFAULT_STAGES>(DEFAULT_STAGES);
  const stageMap = useMemo(() => Object.fromEntries(stages.map(s => [s.key, s])), [stages]);
  const [grouped, setGrouped] = useState<Record<string, any[]>>({});
  const [allDeals, setAllDeals] = useState<any[]>([]);
  const [totalValue, setTotalValue] = useState(0);
  const [showAdd, setShowAdd] = useState(false);
  const [leads, setLeads] = useState<any[]>([]);
  const [newDeal, setNewDeal] = useState({ lead_id: "", title: "", stage: "inquiry", value: "", notes: "" });
  const [activeDeal, setActiveDeal] = useState<any>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const fetchPipeline = async () => {
    try {
      const res = await api.get("/api/pipeline");
      setGrouped(res.data.grouped);
      setAllDeals(res.data.deals || []);
      const val = (res.data.deals || [])
        .filter((d: any) => !["closed_won", "closed_lost"].includes(d.stage))
        .reduce((s: number, d: any) => s + (d.value || 0), 0);
      setTotalValue(val);
    } catch {}
  };

  useEffect(() => {
    fetchPipeline();
    api.get("/api/leads", { params: { limit: 100 } }).then(r => setLeads(r.data.items)).catch(() => {});
    api.get("/api/workspace/config/pipeline_stages")
      .then(r => {
        const ws = r.data?.value;
        if (Array.isArray(ws) && ws.length > 0) setStages(buildStagesFromConfig(ws));
      })
      .catch(() => {});
  }, [user]);

  const handleDragStart = (event: DragStartEvent) => {
    const deal = allDeals.find(d => d.deal_id === event.active.id);
    setActiveDeal(deal || null);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveDeal(null);
    const { active, over } = event;
    if (!over) return;
    const dealId = active.id as string;
    const newStage = over.id as string;
    const deal = allDeals.find(d => d.deal_id === dealId);
    if (!deal || deal.stage === newStage) return;

    // Optimistic update
    setGrouped(prev => {
      const next = { ...prev };
      Object.keys(next).forEach(k => { next[k] = next[k].filter(d => d.deal_id !== dealId); });
      const moved = { ...deal, stage: newStage };
      next[newStage] = [...(next[newStage] || []), moved];
      return next;
    });
    setAllDeals(prev => prev.map(d => d.deal_id === dealId ? { ...d, stage: newStage } : d));

    try {
      await api.put(`/api/pipeline/${dealId}/stage`, { stage: newStage });
    } catch {
      toast({ title: "Failed to move deal", variant: "destructive" });
      fetchPipeline();
    }
  };

  const handleDeleteDeal = async (dealId: string) => {
    try {
      await api.delete(`/api/pipeline/${dealId}`);
      fetchPipeline();
    } catch { toast({ title: "Delete failed", variant: "destructive" }); }
  };

  const handleAddDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const body: any = { ...newDeal };
      if (body.value) body.value = parseFloat(body.value);
      else delete body.value;
      await api.post("/api/pipeline", body);
      toast({ title: "Deal created!" });
      setShowAdd(false);
      setNewDeal({ lead_id: "", title: "", stage: "inquiry", value: "", notes: "" });
      fetchPipeline();
    } catch (err: any) {
      toast({ title: "Error", description: err?.response?.data?.detail || "Failed", variant: "destructive" });
    }
  };

  return (
    <Layout title={t("pipeline.title")}>
      <div className="space-y-4 h-full flex flex-col">
        {/* Stats Bar */}
        <div className="flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span className="w-4 h-4 text-accent font-bold">{sym}</span>
            <span>Active pipeline: <span className="font-bold text-foreground">
              {totalValue >= 1000000 ? `${sym}${(totalValue / 1000000).toFixed(1)}M` : `${sym}${(totalValue / 1000).toFixed(0)}K`}
            </span></span>
          </div>
          <Button size="sm" className="bg-accent hover:bg-accent/90 text-white" onClick={() => setShowAdd(true)} data-testid="add-deal-btn">
            <Plus className="w-4 h-4 mr-1.5" /> {t("pipeline.add_deal")}
          </Button>
        </div>

        {/* Kanban Board */}
        <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
          <div className="flex gap-3 sm:gap-4 overflow-x-auto pb-4 flex-1 [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-muted-foreground/30" data-testid="kanban-board">
            {stages.map(stage => (
              <KanbanColumn
                key={stage.key}
                stage={stage}
                deals={grouped[stage.key] || []}
                onDelete={handleDeleteDeal}
                stageMap={stageMap}
                sym={sym}
              />
            ))}
          </div>
          <DragOverlay>
            {activeDeal ? <DealCardOverlay deal={activeDeal} stageMap={stageMap} sym={sym} /> : null}
          </DragOverlay>
        </DndContext>
      </div>

      {/* Add Deal Dialog */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add New Deal</DialogTitle></DialogHeader>
          <form onSubmit={handleAddDeal} className="space-y-3 pt-2">
            <Select value={newDeal.lead_id} onValueChange={v => setNewDeal(f => ({ ...f, lead_id: v }))}>
              <SelectTrigger data-testid="deal-lead-select"><SelectValue placeholder="Select Lead *" /></SelectTrigger>
              <SelectContent>
                {leads.map((l: any) => <SelectItem key={l.lead_id} value={l.lead_id}>{l.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input placeholder="Deal title *" value={newDeal.title} onChange={e => setNewDeal(f => ({ ...f, title: e.target.value }))} required data-testid="deal-title-input" />
            <div className="grid grid-cols-2 gap-3">
              <Select value={newDeal.stage} onValueChange={v => setNewDeal(f => ({ ...f, stage: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {stages.map(s => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <Input placeholder="Value ($)" type="number" value={newDeal.value} onChange={e => setNewDeal(f => ({ ...f, value: e.target.value }))} />
            </div>
            <Input placeholder="Notes" value={newDeal.notes} onChange={e => setNewDeal(f => ({ ...f, notes: e.target.value }))} />
            <Button type="submit" className="w-full bg-accent hover:bg-accent/90 text-white" data-testid="save-deal-btn">Create Deal</Button>
          </form>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
