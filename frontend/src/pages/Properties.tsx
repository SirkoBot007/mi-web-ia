// Properties list page with search and filters
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Plus, Search, Home, BedDouble, Bath, Maximize2 } from "lucide-react";
import Layout from "@/components/Layout";
import { useAuth, api } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { getCurrencySymbol } from "@/lib/constants";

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

const STATUS_STYLES: Record<string, string> = {
  available: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  under_offer: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  sold: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  rented: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
};

const PLACEHOLDER = "https://images.unsplash.com/photo-1706808849803-f61304e024ab?w=400&q=60";

export default function Properties() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useTranslation();
  const sym = getCurrencySymbol();
  const [props, setProps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [citySearch, setCitySearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [newProp, setNewProp] = useState({ title: "", type: "house", status: "available", price: "", address: "", city: "", bedrooms: "", bathrooms: "", area_sqft: "", description: "" });
  const [customFieldDefs, setCustomFieldDefs] = useState<any[]>([]);
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>({});

  const fetchProps = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (typeFilter !== "all") params.type = typeFilter;
      if (statusFilter !== "all") params.status = statusFilter;
      if (citySearch) params.city = citySearch;
      const res = await api.get("/api/properties", { params });
      setProps(res.data.items);
    } catch { toast({ title: "Failed to load properties", variant: "destructive" }); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchProps(); }, [user, typeFilter, statusFilter]);
  useEffect(() => { const t = setTimeout(fetchProps, 400); return () => clearTimeout(t); }, [citySearch]);
  useEffect(() => { api.get("/api/custom-fields?entity=property").then(r => setCustomFieldDefs(r.data.fields || [])).catch(() => {}); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const body: any = { ...newProp };
      body.price = parseFloat(body.price);
      if (body.bedrooms) body.bedrooms = parseInt(body.bedrooms);
      else delete body.bedrooms;
      if (body.bathrooms) body.bathrooms = parseInt(body.bathrooms);
      else delete body.bathrooms;
      if (body.area_sqft) body.area_sqft = parseFloat(body.area_sqft);
      else delete body.area_sqft;
      if (Object.keys(customFieldValues).length > 0) body.custom_fields = customFieldValues;
      await api.post("/api/properties", body);
      toast({ title: "Property created!" });
      setShowAdd(false);
      setCustomFieldValues({});
      fetchProps();
    } catch (err: any) {
      toast({ title: "Error", description: err?.response?.data?.detail || "Failed", variant: "destructive" });
    }
  };

  return (
    <Layout title={t("properties.title")}>
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="space-y-2 sm:space-y-0">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder={t("properties.search")}
                className="pl-9"
                value={citySearch}
                onChange={e => setCitySearch(e.target.value)}
                data-testid="prop-city-search"
              />
            </div>
            <Button size="sm" className="bg-accent hover:bg-accent/90 text-white flex-shrink-0 sm:hidden" onClick={() => setShowAdd(true)} data-testid="add-property-btn-mobile">
              <Plus className="w-4 h-4" />
            </Button>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-32 sm:w-36 flex-shrink-0" data-testid="prop-type-filter">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("properties.all_types")}</SelectItem>
                {["house", "apartment", "condo", "commercial", "land"].map(t => (
                  <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-32 sm:w-36 flex-shrink-0" data-testid="prop-status-filter">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("properties.all_status")}</SelectItem>
                {["available", "under_offer", "sold", "rented"].map(s => (
                  <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="sm" className="bg-accent hover:bg-accent/90 text-white ml-auto hidden sm:flex" onClick={() => setShowAdd(true)} data-testid="add-property-btn">
              <Plus className="w-4 h-4 mr-1.5" /> {t("properties.add_property")}
            </Button>
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {[...Array(6)].map((_, i) => <div key={i} className="h-72 bg-muted animate-pulse rounded-xl" />)}
          </div>
        ) : props.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
            <Home className="w-12 h-12 mb-3 opacity-30" />
            <p>{t("properties.no_properties")}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {props.map(prop => (
              <Card
                key={prop.property_id}
                className="overflow-hidden cursor-pointer hover:shadow-lg transition-all group animate-fade-in"
                onClick={() => navigate(`/properties/${prop.property_id}`)}
                data-testid={`property-card-${prop.property_id}`}
              >
                <div className="relative overflow-hidden h-44">
                  <img
                    src={prop.images?.[0] || PLACEHOLDER}
                    alt={prop.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    onError={e => { (e.target as HTMLImageElement).src = PLACEHOLDER; }}
                  />
                  <span className={`absolute top-3 right-3 text-xs px-2 py-0.5 rounded-full font-semibold capitalize ${STATUS_STYLES[prop.status] || ""}`}>
                    {prop.status?.replace("_", " ")}
                  </span>
                  <span className="absolute bottom-3 left-3 bg-black/70 text-white text-sm font-bold px-2 py-0.5 rounded-md">
                    {prop.price >= 1000000 ? `${sym}${(prop.price / 1000000).toFixed(2)}M` : `${sym}${(prop.price / 1000).toFixed(0)}K`}
                  </span>
                </div>
                <div className="p-4">
                  <h3 className="font-bold text-sm leading-tight line-clamp-1 mb-1">{prop.title}</h3>
                  <p className="text-xs text-muted-foreground mb-3">{prop.address}, {prop.city}</p>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    {prop.bedrooms && <span className="flex items-center gap-1"><BedDouble className="w-3.5 h-3.5" />{prop.bedrooms}</span>}
                    {prop.bathrooms && <span className="flex items-center gap-1"><Bath className="w-3.5 h-3.5" />{prop.bathrooms}</span>}
                    {prop.area_sqft && <span className="flex items-center gap-1"><Maximize2 className="w-3.5 h-3.5" />{prop.area_sqft.toLocaleString()} ft²</span>}
                    <span className="ml-auto capitalize text-xs font-medium">{prop.type}</span>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Add Property Dialog */}
      <Dialog open={showAdd} onOpenChange={v => { setShowAdd(v); if (!v) setCustomFieldValues({}); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Add New Property</DialogTitle></DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3 pt-2">
            <Input placeholder="Title *" value={newProp.title} onChange={e => setNewProp(f => ({ ...f, title: e.target.value }))} required data-testid="prop-title-input" />
            <div className="grid grid-cols-2 gap-3">
              <Select value={newProp.type} onValueChange={v => setNewProp(f => ({ ...f, type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["house", "apartment", "condo", "commercial", "land"].map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={newProp.status} onValueChange={v => setNewProp(f => ({ ...f, status: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["available", "under_offer", "sold", "rented"].map(s => <SelectItem key={s} value={s}>{s.replace("_", " ")}</SelectItem>)}
                </SelectContent>
              </Select>
              <Input placeholder="Price *" type="number" value={newProp.price} onChange={e => setNewProp(f => ({ ...f, price: e.target.value }))} required />
              <Input placeholder="City *" value={newProp.city} onChange={e => setNewProp(f => ({ ...f, city: e.target.value }))} required />
              <Input placeholder="Bedrooms" type="number" value={newProp.bedrooms} onChange={e => setNewProp(f => ({ ...f, bedrooms: e.target.value }))} />
              <Input placeholder="Bathrooms" type="number" value={newProp.bathrooms} onChange={e => setNewProp(f => ({ ...f, bathrooms: e.target.value }))} />
            </div>
            <Input placeholder="Address" value={newProp.address} onChange={e => setNewProp(f => ({ ...f, address: e.target.value }))} />
            {customFieldDefs.length > 0 && (
              <div className="border-t border-border pt-3 space-y-3">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Custom Fields</p>
                {customFieldDefs.map(field => (
                  <div key={field.field_id} className="space-y-1" data-testid={`cf-input-${field.key}`}>
                    <Label className="text-xs font-medium">{field.label}{field.required && <span className="text-destructive ml-0.5">*</span>}</Label>
                    {renderCFInput(field, customFieldValues, setCustomFieldValues)}
                  </div>
                ))}
              </div>
            )}
            <Button type="submit" className="w-full bg-accent hover:bg-accent/90 text-white" data-testid="save-property-btn">Save Property</Button>
          </form>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
