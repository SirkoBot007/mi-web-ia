/**
 * CustomFieldsTab — self-contained custom field management.
 * Extracted from Settings.tsx to keep that file manageable.
 */
import React, { useCallback, useEffect, useState } from "react";
import { Save, Trash2, Plus, GripVertical } from "lucide-react";
import { api } from "@/contexts/AuthContext";
import { useAuth } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";

const FIELD_TYPES = [
  { value: "text", label: "Text" }, { value: "number", label: "Number" },
  { value: "dropdown", label: "Dropdown" }, { value: "date", label: "Date" },
  { value: "checkbox", label: "Checkbox" }, { value: "longtext", label: "Long Text" },
  { value: "url", label: "URL" }, { value: "email", label: "Email" }, { value: "phone", label: "Phone" },
];

const FIELD_TYPE_COLORS: Record<string, string> = {
  text: "bg-blue-100 text-blue-700", number: "bg-purple-100 text-purple-700",
  dropdown: "bg-amber-100 text-amber-700", date: "bg-teal-100 text-teal-700",
  checkbox: "bg-emerald-100 text-emerald-700", longtext: "bg-slate-100 text-slate-700",
  url: "bg-cyan-100 text-cyan-700", email: "bg-pink-100 text-pink-700", phone: "bg-orange-100 text-orange-700",
};

export function CustomFieldsTab() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [cfEntity, setCfEntity] = useState<"lead" | "property">("lead");
  const [cfFields, setCfFields] = useState<any[]>([]);
  const [loadingCF, setLoadingCF] = useState(false);
  const [showAddField, setShowAddField] = useState(false);
  const [newField, setNewField] = useState({ label: "", type: "text", required: false, placeholder: "", options: "" });
  const [editField, setEditField] = useState<any>(null);
  const [savingCF, setSavingCF] = useState(false);

  const fetchCF = useCallback(async () => {
    setLoadingCF(true);
    try { const r = await api.get(`/api/custom-fields?entity=${cfEntity}`); setCfFields(r.data.fields || []); }
    catch { /* ignore */ } finally { setLoadingCF(false); }
  }, [cfEntity]);

  useEffect(() => { fetchCF(); }, [fetchCF]);

  const handleAddField = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCF(true);
    try {
      const body = {
        entity_type: cfEntity,
        label: newField.label,
        type: newField.type,
        required: newField.required,
        placeholder: newField.placeholder,
        options: newField.type === "dropdown" ? newField.options.split(",").map(o => o.trim()).filter(Boolean) : [],
      };
      const res = await api.post("/api/custom-fields", body);
      setCfFields(p => [...p, res.data]);
      setShowAddField(false);
      setNewField({ label: "", type: "text", required: false, placeholder: "", options: "" });
      toast({ title: "Custom field created" });
    } catch (err: any) {
      toast({ title: "Error", description: err?.response?.data?.detail || "Failed", variant: "destructive" });
    } finally { setSavingCF(false); }
  };

  const handleUpdateField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editField) return;
    setSavingCF(true);
    try {
      const body = {
        label: editField.label,
        required: editField.required,
        placeholder: editField.placeholder,
        options: editField.type === "dropdown" ? (editField.optionsStr || "").split(",").map((o: string) => o.trim()).filter(Boolean) : editField.options,
      };
      await api.put(`/api/custom-fields/${editField.field_id}`, body);
      setCfFields(p => p.map(f => f.field_id === editField.field_id ? { ...f, ...body } : f));
      setEditField(null);
      toast({ title: "Field updated" });
    } catch { toast({ title: "Update failed", variant: "destructive" }); }
    finally { setSavingCF(false); }
  };

  const handleDeleteField = async (fieldId: string) => {
    if (!window.confirm("Delete this custom field?")) return;
    try {
      await api.delete(`/api/custom-fields/${fieldId}`);
      setCfFields(p => p.filter(f => f.field_id !== fieldId));
      toast({ title: "Field deleted" });
    } catch { toast({ title: "Delete failed", variant: "destructive" }); }
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button onClick={() => setCfEntity("lead")} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${cfEntity === "lead" ? "bg-accent text-white" : "bg-muted text-muted-foreground hover:bg-muted/80"}`} data-testid="cf-entity-lead">Lead Fields</button>
        <button onClick={() => setCfEntity("property")} className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${cfEntity === "property" ? "bg-accent text-white" : "bg-muted text-muted-foreground hover:bg-muted/80"}`} data-testid="cf-entity-property">Property Fields</button>
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-bold font-heading">{cfEntity === "lead" ? "Lead" : "Property"} Custom Fields</h3>
            <p className="text-xs text-muted-foreground mt-0.5">Fields appear in the Add {cfEntity === "lead" ? "Lead" : "Property"} dialog</p>
          </div>
          {user?.role === "admin" && (
            <Button size="sm" className="bg-accent hover:bg-accent/90 text-white h-8 text-xs" onClick={() => setShowAddField(true)} data-testid="add-field-btn">
              <Plus className="w-3.5 h-3.5 mr-1" /> Add Field
            </Button>
          )}
        </div>

        {loadingCF ? (
          [...Array(3)].map((_, i) => <div key={i} className="h-12 bg-muted animate-pulse rounded-lg mb-2" />)
        ) : cfFields.length === 0 ? (
          <div className="text-center py-10">
            <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mx-auto mb-3"><Plus className="w-5 h-5 text-muted-foreground" /></div>
            <p className="text-sm font-medium">No custom fields yet</p>
            <p className="text-xs text-muted-foreground mt-1">Add fields to collect additional data during {cfEntity} intake</p>
            {user?.role === "admin" && <Button size="sm" variant="outline" className="mt-3" onClick={() => setShowAddField(true)}>Add your first field</Button>}
          </div>
        ) : (
          <div className="space-y-2" data-testid="cf-fields-list">
            {cfFields.map(f => (
              <div key={f.field_id} className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg border border-border" data-testid={`cf-field-${f.field_id}`}>
                <GripVertical className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className={`text-[10px] px-2 py-0.5 rounded font-medium ${FIELD_TYPE_COLORS[f.type] || "bg-muted text-muted-foreground"}`}>{f.type}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{f.label}</span>
                    {f.required && <span className="text-[10px] px-1.5 py-0.5 bg-red-100 text-red-700 rounded font-medium">Required</span>}
                  </div>
                  <span className="text-xs text-muted-foreground font-mono">{f.key}</span>
                </div>
                {user?.role === "admin" && (
                  <div className="flex gap-1 flex-shrink-0">
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => setEditField({ ...f, optionsStr: (f.options || []).join(", ") })} data-testid={`edit-field-${f.field_id}`}><Save className="w-3.5 h-3.5" /></Button>
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive" onClick={() => handleDeleteField(f.field_id)} data-testid={`delete-field-${f.field_id}`}><Trash2 className="w-3.5 h-3.5" /></Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Add Field Dialog */}
      <Dialog open={showAddField} onOpenChange={setShowAddField}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Add Custom Field — {cfEntity === "lead" ? "Lead" : "Property"}</DialogTitle></DialogHeader>
          <form onSubmit={handleAddField} className="space-y-4 pt-1">
            <div className="space-y-1.5">
              <Label>Label *</Label>
              <Input value={newField.label} onChange={e => setNewField(p => ({ ...p, label: e.target.value }))} placeholder="e.g. Investment Budget" required data-testid="cf-label-input" />
              {newField.label && <p className="text-xs text-muted-foreground">Key: <code className="font-mono">{newField.label.toLowerCase().replace(/[^a-z0-9\s]/g,"").trim().replace(/\s+/g,"_")}</code></p>}
            </div>
            <div className="space-y-1.5">
              <Label>Type *</Label>
              <Select value={newField.type} onValueChange={v => setNewField(p => ({ ...p, type: v }))}>
                <SelectTrigger data-testid="cf-type-select"><SelectValue /></SelectTrigger>
                <SelectContent>{FIELD_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {newField.type !== "checkbox" && (
              <div className="space-y-1.5">
                <Label>Placeholder</Label>
                <Input value={newField.placeholder} onChange={e => setNewField(p => ({ ...p, placeholder: e.target.value }))} placeholder="Optional hint text..." data-testid="cf-placeholder-input" />
              </div>
            )}
            {newField.type === "dropdown" && (
              <div className="space-y-1.5">
                <Label>Options <span className="text-muted-foreground font-normal">(comma-separated)</span></Label>
                <Input value={newField.options} onChange={e => setNewField(p => ({ ...p, options: e.target.value }))} placeholder="Option A, Option B, Option C" data-testid="cf-options-input" />
              </div>
            )}
            <div className="flex items-center justify-between py-2 border-t border-border">
              <div><p className="text-sm font-medium">Required field</p><p className="text-xs text-muted-foreground">Must be filled before saving</p></div>
              <button type="button" onClick={() => setNewField(p => ({ ...p, required: !p.required }))} className={`relative w-10 h-5 rounded-full transition-colors ${newField.required ? "bg-accent" : "bg-muted"}`} data-testid="cf-required-toggle">
                <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${newField.required ? "translate-x-5" : ""}`} />
              </button>
            </div>
            <Button type="submit" className="w-full bg-accent hover:bg-accent/90 text-white" disabled={savingCF || !newField.label.trim()} data-testid="save-field-btn">
              {savingCF ? "Creating..." : "Create Field"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Field Dialog */}
      {editField && (
        <Dialog open={!!editField} onOpenChange={() => setEditField(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader><DialogTitle>Edit Field: {editField.label}</DialogTitle></DialogHeader>
            <form onSubmit={handleUpdateField} className="space-y-4 pt-1">
              <div className="space-y-1.5">
                <Label>Label</Label>
                <Input value={editField.label} onChange={e => setEditField((p: any) => ({ ...p, label: e.target.value }))} required data-testid="cf-edit-label" />
              </div>
              {editField.type !== "checkbox" && (
                <div className="space-y-1.5">
                  <Label>Placeholder</Label>
                  <Input value={editField.placeholder || ""} onChange={e => setEditField((p: any) => ({ ...p, placeholder: e.target.value }))} data-testid="cf-edit-placeholder" />
                </div>
              )}
              {editField.type === "dropdown" && (
                <div className="space-y-1.5">
                  <Label>Options <span className="text-muted-foreground font-normal">(comma-separated)</span></Label>
                  <Input value={editField.optionsStr || ""} onChange={e => setEditField((p: any) => ({ ...p, optionsStr: e.target.value }))} data-testid="cf-edit-options" />
                </div>
              )}
              <div className="flex items-center justify-between py-2 border-t border-border">
                <div><p className="text-sm font-medium">Required field</p></div>
                <button type="button" onClick={() => setEditField((p: any) => ({ ...p, required: !p.required }))} className={`relative w-10 h-5 rounded-full transition-colors ${editField.required ? "bg-accent" : "bg-muted"}`}>
                  <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${editField.required ? "translate-x-5" : ""}`} />
                </button>
              </div>
              <Button type="submit" className="w-full bg-accent hover:bg-accent/90 text-white" disabled={savingCF}>
                {savingCF ? "Saving..." : "Save Changes"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
