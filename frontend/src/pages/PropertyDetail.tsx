// Property detail page
import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, BedDouble, Bath, Maximize2, MapPin, Edit, Save, X, Users, Sparkles, Plus, Search } from "lucide-react";
import Layout from "@/components/Layout";
import { useAuth, api } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { getCurrencySymbol } from "@/lib/constants";

const PLACEHOLDER = "https://images.unsplash.com/photo-1706808849803-f61304e024ab?w=800&q=70";

const STATUS_STYLES: Record<string, string> = {
  available: "bg-emerald-100 text-emerald-700",
  under_offer: "bg-yellow-100 text-yellow-700",
  sold: "bg-red-100 text-red-700",
  rented: "bg-blue-100 text-blue-700",
};

export default function PropertyDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const sym = getCurrencySymbol();
  const [prop, setProp] = useState<any>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<any>({});
  const [linkedLeads, setLinkedLeads] = useState<any[]>([]);
  const [genDesc, setGenDesc] = useState("");
  const [generating, setGenerating] = useState(false);
  const [showDescDialog, setShowDescDialog] = useState(false);
  const [cfDefs, setCfDefs] = useState<any[]>([]);
  const [showLinkDialog, setShowLinkDialog] = useState(false);
  const [linkSearch, setLinkSearch] = useState("");
  const [linkSearchResults, setLinkSearchResults] = useState<any[]>([]);
  const [linkLoading, setLinkLoading] = useState(false);

  useEffect(() => {
    api.get(`/api/properties/${id}`).then(r => {
      setProp(r.data);
      setForm(r.data);
    }).catch(() => navigate("/properties"));
    api.get(`/api/properties/${id}/linked-leads`)
      .then(r => setLinkedLeads(r.data.leads))
      .catch(() => {});
    api.get("/api/custom-fields?entity=property").then(r => setCfDefs(r.data.fields || [])).catch(() => {});
  }, [id, user]);

  const handleSave = async () => {
    try {
      const res = await api.put(`/api/properties/${id}`, form);
      setProp(res.data);
      setEditing(false);
      toast({ title: "Property updated!" });
    } catch { toast({ title: "Update failed", variant: "destructive" }); }
  };

  const handleGenerateDesc = async () => {
    setGenerating(true);
    try {
      const res = await api.post(`/api/ai/property-description/${id}`);
      setGenDesc(res.data.description);
      setShowDescDialog(true);
    } catch { toast({ title: "Generation failed", variant: "destructive" }); }
    finally { setGenerating(false); }
  };

  const handleUseDescription = async () => {
    try {
      const res = await api.put(`/api/properties/${id}`, { ...prop, description: genDesc });
      setProp(res.data);
      setForm(res.data);
      setShowDescDialog(false);
      toast({ title: "Description saved!" });
    } catch { toast({ title: "Save failed", variant: "destructive" }); }
  };

  useEffect(() => {
    if (!linkSearch.trim()) { setLinkSearchResults([]); return; }
    setLinkLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await api.get("/api/leads", { params: { search: linkSearch, limit: 10 } });
        setLinkSearchResults(res.data.items);
      } catch { setLinkSearchResults([]); }
      finally { setLinkLoading(false); }
    }, 300);
    return () => clearTimeout(t);
  }, [linkSearch]);

  const handleLinkLead = async (lead: any) => {
    try {
      await api.post("/api/pipeline", {
        lead_id: lead.lead_id,
        property_id: id,
        title: `${lead.name} — ${prop?.title || "Property"}`,
        stage: "inquiry",
      });
      toast({ title: "Lead linked!" });
      setShowLinkDialog(false);
      setLinkSearch("");
      setLinkSearchResults([]);
      const r = await api.get(`/api/properties/${id}/linked-leads`);
      setLinkedLeads(r.data.leads);
    } catch (err: any) {
      const status = err?.response?.status;
      if (status === 409) {
        toast({ title: "Already linked", description: "This lead is already linked to this property.", variant: "destructive" });
      } else {
        toast({ title: "Link failed", variant: "destructive" });
      }
    }
  };

  if (!prop) return <Layout title="Property"><div className="flex items-center justify-center h-64"><div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin" /></div></Layout>;

  return (
    <>
    <Layout title="Property Detail">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate("/properties")}>
            <ArrowLeft className="w-4 h-4 mr-1" /> Properties
          </Button>
          {user?.role !== "agent" && (
            editing ? (
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => { setEditing(false); setForm(prop); }}><X className="w-4 h-4 mr-1" /> Cancel</Button>
                <Button size="sm" className="bg-accent text-white hover:bg-accent/90" onClick={handleSave}><Save className="w-4 h-4 mr-1" /> Save</Button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={handleGenerateDesc} disabled={generating} data-testid="generate-desc-btn">
                  <Sparkles className="w-4 h-4 mr-1" />{generating ? "Generating..." : "AI Description"}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setEditing(true)} data-testid="edit-property-btn">
                  <Edit className="w-4 h-4 mr-1" /> Edit
                </Button>
              </div>
            )
          )}
        </div>

        {/* Hero Image */}
        <div className="rounded-xl overflow-hidden h-72 md:h-96">
          <img
            src={prop.images?.[0] || PLACEHOLDER}
            alt={prop.title}
            className="w-full h-full object-cover"
            onError={e => { (e.target as HTMLImageElement).src = PLACEHOLDER; }}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-4">
            <div>
              {editing ? (
                <Input value={form.title || ""} onChange={e => setForm((f: any) => ({ ...f, title: e.target.value }))} className="text-2xl font-bold font-heading h-12" />
              ) : (
                <h1 className="text-2xl font-bold font-heading">{prop.title}</h1>
              )}
              <div className="flex items-center gap-2 mt-1 text-muted-foreground">
                <MapPin className="w-4 h-4" />
                {editing ? (
                  <div className="flex gap-2">
                    <Input value={form.address || ""} onChange={e => setForm((f: any) => ({ ...f, address: e.target.value }))} placeholder="Address" className="h-8 text-sm" />
                    <Input value={form.city || ""} onChange={e => setForm((f: any) => ({ ...f, city: e.target.value }))} placeholder="City" className="h-8 text-sm w-32" />
                  </div>
                ) : (
                  <span className="text-sm">{prop.address}, {prop.city}</span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5 text-3xl font-black font-heading">
                <span className="text-accent">{sym}</span>
                {editing ? (
                  <Input type="number" value={form.price || ""} onChange={e => setForm((f: any) => ({ ...f, price: parseFloat(e.target.value) }))} className="text-2xl font-bold w-40 h-10" />
                ) : (
                  prop.price >= 1000000
                ? `${(prop.price / 1000000).toFixed(2)}M`
                : `${(prop.price / 1000).toFixed(0)}K`
                )}
              </div>
              <span className={`text-sm px-3 py-1 rounded-full font-semibold capitalize ${STATUS_STYLES[prop.status] || ""}`}>
                {editing ? (
                  <Select value={form.status} onValueChange={v => setForm((f: any) => ({ ...f, status: v }))}>
                    <SelectTrigger className="h-7 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {["available", "under_offer", "sold", "rented"].map(s => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : prop.status?.replace("_", " ")}
              </span>
            </div>

            {prop.description && (
              <Card className="p-4">
                <h3 className="font-semibold mb-2">Description</h3>
                <p className="text-sm text-muted-foreground">{prop.description}</p>
              </Card>
            )}
          </div>

          <div className="space-y-4">
            <Card className="p-5">
              <h3 className="font-bold font-heading mb-3">Details</h3>
              <div className="space-y-3">
                {[
                  { label: "Type", value: prop.type, icon: null },
                  { label: "Bedrooms", value: prop.bedrooms, icon: <BedDouble className="w-4 h-4" /> },
                  { label: "Bathrooms", value: prop.bathrooms, icon: <Bath className="w-4 h-4" /> },
                  { label: "Area", value: prop.area_sqft ? `${prop.area_sqft.toLocaleString()} ft²` : null, icon: <Maximize2 className="w-4 h-4" /> },
                ].filter(d => d.value).map(({ label, value, icon }) => (
                  <div key={label} className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground flex items-center gap-1.5">{icon}{label}</span>
                    <span className="font-semibold capitalize">{value}</span>
                  </div>
                ))}
              </div>
            </Card>

            {/* Custom Fields */}
            {cfDefs.length > 0 && prop.custom_fields && Object.keys(prop.custom_fields).length > 0 && (
              <Card className="p-5" data-testid="property-custom-fields">
                <h3 className="font-bold font-heading mb-3">Custom Data</h3>
                <div className="space-y-2">
                  {cfDefs.filter(f => prop.custom_fields?.[f.key] !== undefined && prop.custom_fields?.[f.key] !== "").map(f => (
                    <div key={f.field_id} className="flex items-start justify-between text-sm gap-2">
                      <span className="text-muted-foreground flex-shrink-0">{f.label}:</span>
                      <span className="font-medium text-right break-all">
                        {f.type === "checkbox" ? (prop.custom_fields[f.key] ? "Yes" : "No") : String(prop.custom_fields[f.key])}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Linked Leads */}
            <Card className="p-5">
              <div className="flex items-center gap-2 mb-3">
                <Users className="w-4 h-4 text-accent" />
                <h3 className="font-bold font-heading">Linked Leads</h3>
                <span className="ml-auto text-xs bg-muted text-muted-foreground px-1.5 py-0.5 rounded-full">{linkedLeads.length}</span>
                {user?.role !== "agent" && (
                  <Button size="sm" variant="outline" className="h-7 text-xs px-2" onClick={() => setShowLinkDialog(true)} data-testid="link-lead-btn">
                    <Plus className="w-3 h-3 mr-1" /> Link Lead
                  </Button>
                )}
              </div>
              {linkedLeads.length === 0 ? (
                <p className="text-xs text-muted-foreground py-2">No leads linked via pipeline deals yet.</p>
              ) : (
                <div className="space-y-2">
                  {linkedLeads.map(lead => (
                    <div
                      key={lead.lead_id}
                      className="flex items-center gap-2 p-2 rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
                      onClick={() => navigate(`/leads/${lead.lead_id}`)}
                      data-testid={`linked-lead-${lead.lead_id}`}
                    >
                      <div className="w-7 h-7 rounded-full bg-accent/10 flex items-center justify-center text-accent font-bold text-xs flex-shrink-0">
                        {lead.name[0]}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate">{lead.name}</p>
                        <p className="text-xs text-muted-foreground capitalize">{lead.status}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </Layout>

    {/* AI Description Dialog */}
    <Dialog open={showDescDialog} onOpenChange={setShowDescDialog}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><Sparkles className="w-4 h-4 text-accent" /> AI-Generated Description</DialogTitle></DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="bg-muted/50 rounded-lg p-4 text-sm leading-relaxed whitespace-pre-wrap max-h-64 overflow-y-auto" data-testid="ai-desc-preview">
            {genDesc}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setShowDescDialog(false)}>Discard</Button>
            <Button className="flex-1 bg-accent hover:bg-accent/90 text-white" onClick={handleUseDescription} data-testid="use-desc-btn">
              Use this description
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>

    {/* Link Lead Dialog */}
    <Dialog open={showLinkDialog} onOpenChange={v => { setShowLinkDialog(v); if (!v) { setLinkSearch(""); setLinkSearchResults([]); } }}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Link Lead to Property</DialogTitle></DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search leads..."
              value={linkSearch}
              onChange={e => setLinkSearch(e.target.value)}
              data-testid="link-lead-search"
            />
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {linkLoading ? (
              <div className="text-center py-4 text-sm text-muted-foreground">Searching...</div>
            ) : linkSearchResults.length === 0 && linkSearch ? (
              <div className="text-center py-4 text-sm text-muted-foreground">No leads found</div>
            ) : linkSearchResults.map(lead => (
              <div
                key={lead.lead_id}
                className="flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-muted/50 cursor-pointer transition-colors"
                onClick={() => handleLinkLead(lead)}
                data-testid={`link-lead-option-${lead.lead_id}`}
              >
                <div className="w-8 h-8 rounded-full bg-accent/10 flex items-center justify-center text-accent font-bold text-xs flex-shrink-0">
                  {lead.name[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{lead.name}</p>
                  <p className="text-xs text-muted-foreground capitalize">{lead.status}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  </>
  );
}
