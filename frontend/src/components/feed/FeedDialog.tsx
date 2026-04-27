import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/contexts/AuthContext";
import { Webhook, Upload, Globe, RefreshCw, Plus, Play, Loader2, XCircle, CheckCircle2, ArrowRight, X } from "lucide-react";
import { METHODS, PRESETS, TRANSFORMS, UNIT_TYPES, STD_CRM_FIELDS, DEFAULT_MAPPING, SAMPLE_JSON } from "@/lib/feed-constants";

// ── Transform config editor ────────────────────────────────────────────────────
function TransformConfig({ transform, config, onChange }: { transform: string; config: any; onChange: (c: any) => void }) {
  if (transform === "value_map") {
    const pairs = Object.entries(config?.map || {});
    const text = pairs.map(([k, v]) => `${k}=${v}`).join("\n");
    return (
      <div className="mt-1">
        <textarea
          value={text}
          onChange={e => {
            const m: Record<string, string> = {};
            e.target.value.split("\n").forEach(line => {
              const eq = line.indexOf("=");
              if (eq > 0) m[line.slice(0, eq).trim()] = line.slice(eq + 1).trim();
            });
            onChange({ map: m });
          }}
          rows={3}
          placeholder={"For Sale=available\nPending=under_offer\nSold=sold"}
          className="w-full text-xs px-2 py-1.5 rounded border border-input bg-background font-mono resize-none focus:outline-none focus:ring-1 focus:ring-ring"
        />
        <p className="text-[10px] text-muted-foreground mt-0.5">One mapping per line: source=target</p>
      </div>
    );
  }
  if (transform === "unit_convert") {
    return (
      <select
        value={config?.unit_type || ""}
        onChange={e => onChange({ unit_type: e.target.value })}
        className="mt-1 w-full h-7 px-2 text-xs rounded border border-input bg-background focus:outline-none"
      >
        <option value="">Select unit...</option>
        {UNIT_TYPES.map(u => <option key={u.id} value={u.id}>{u.label}</option>)}
      </select>
    );
  }
  if (transform === "default") {
    return (
      <Input
        value={config?.default_value || ""}
        onChange={e => onChange({ default_value: e.target.value })}
        placeholder="Default value when source is empty"
        className="mt-1 h-7 text-xs"
      />
    );
  }
  return null;
}

// ── Mapping row ────────────────────────────────────────────────────────────────
function MappingRow({ row, idx, crmFields, onChange, onRemove }: {
  row: any; idx: number; crmFields: any[]; onChange: (r: any) => void; onRemove: () => void;
}) {
  return (
    <div className="group grid grid-cols-[1fr_14px_1fr_100px_20px] sm:grid-cols-[1fr_16px_1fr_120px_24px] gap-1.5 sm:gap-2 items-start py-2 border-b border-border/50 last:border-0">
      <Input
        value={row.source_field}
        onChange={e => onChange({ ...row, source_field: e.target.value })}
        placeholder="source.field"
        className="h-8 text-xs font-mono"
        data-testid={`mapping-src-${idx}`}
      />
      <ArrowRight className="w-4 h-4 text-muted-foreground mt-2 flex-shrink-0" />
      <select
        value={row.crm_field}
        onChange={e => onChange({ ...row, crm_field: e.target.value })}
        className="h-8 px-2 text-xs rounded-md border border-input bg-background focus:outline-none"
        data-testid={`mapping-crm-${idx}`}
      >
        <option value="">— CRM field —</option>
        <optgroup label="Standard Fields">
          {STD_CRM_FIELDS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
        </optgroup>
        {crmFields.length > 0 && (
          <optgroup label="Custom Fields">
            {crmFields.map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
          </optgroup>
        )}
      </select>
      <select
        value={row.transform}
        onChange={e => onChange({ ...row, transform: e.target.value, transform_config: {} })}
        className="h-8 px-2 text-xs rounded-md border border-input bg-background focus:outline-none"
        data-testid={`mapping-transform-${idx}`}
      >
        {TRANSFORMS.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
      </select>
      <button onClick={onRemove} className="mt-1.5 text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100">
        <X className="w-4 h-4" />
      </button>
      {["value_map", "unit_convert", "default"].includes(row.transform) && (
        <div className="col-span-5 pl-0 pb-1">
          <TransformConfig
            transform={row.transform}
            config={row.transform_config}
            onChange={c => onChange({ ...row, transform_config: c })}
          />
        </div>
      )}
    </div>
  );
}

// ── Feed dialog (create / edit) ────────────────────────────────────────────────
export function FeedDialog({ feed, onClose, onSaved }: { feed: any | null; onClose: () => void; onSaved: () => void }) {
  const { toast } = useToast();
  const [tab, setTab] = useState<"setup" | "mapping" | "test">("setup");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testInput, setTestInput] = useState(SAMPLE_JSON);
  const [testResults, setTestResults] = useState<any[]>([]);

  const [name, setName] = useState(feed?.name || "");
  const [method, setMethod] = useState(feed?.ingestion_method || "webhook");
  const [preset, setPreset] = useState(feed?.preset || "generic");
  const [mappings, setMappings] = useState<any[]>(feed?.field_mappings || []);
  const [apiUrl, setApiUrl] = useState(feed?.api_pull_url || "");
  const [apiHeaders, setApiHeaders] = useState(JSON.stringify(feed?.api_pull_headers || {}, null, 2));
  const [apiPath, setApiPath] = useState(feed?.api_pull_path || "");
  const [enabled, setEnabled] = useState(feed?.enabled ?? true);
  const [loadingPreset, setLoadingPreset] = useState(false);
  const [customFields, setCustomFields] = useState<any[]>([]);

  useEffect(() => {
    api.get("/api/custom-fields?entity=property").then(r => setCustomFields(r.data.fields || [])).catch(() => {});
  }, []);

  const loadPreset = async (pid: string) => {
    setLoadingPreset(true);
    try {
      const r = await api.get(`/api/feeds/presets/${pid}`);
      setMappings(r.data.mappings || []);
    } catch {
      toast({ title: "Failed to load preset", variant: "destructive" });
    } finally { setLoadingPreset(false); }
  };

  const handlePresetChange = (pid: string) => {
    setPreset(pid);
    if (!feed) loadPreset(pid);
  };

  const handleSave = async () => {
    if (!name.trim()) { toast({ title: "Name is required", variant: "destructive" }); return; }
    setSaving(true);
    try {
      let parsedHeaders = {};
      try { parsedHeaders = JSON.parse(apiHeaders); } catch {}
      const body = { name, ingestion_method: method, preset, field_mappings: mappings, api_pull_url: apiUrl || null, api_pull_headers: parsedHeaders, api_pull_path: apiPath || null, enabled };
      if (feed) await api.put(`/api/feeds/${feed.feed_id}`, body);
      else await api.post("/api/feeds", body);
      toast({ title: feed ? "Feed updated!" : "Feed created!" });
      onSaved();
    } catch (err: any) {
      toast({ title: "Error", description: err?.response?.data?.detail || "Failed", variant: "destructive" });
    } finally { setSaving(false); }
  };

  const handleTest = async () => {
    if (!feed) { toast({ title: "Save the feed first before testing" }); return; }
    setTesting(true);
    try {
      const sample = JSON.parse(testInput);
      const r = await api.post(`/api/feeds/${feed.feed_id}/test`, { sample, mappings });
      setTestResults(r.data.results || []);
    } catch (err: any) {
      toast({ title: "Test failed", description: err?.response?.data?.detail || "Invalid JSON", variant: "destructive" });
    } finally { setTesting(false); }
  };

  return (
    <Dialog open onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-4xl w-[calc(100%-1rem)] sm:w-full max-h-[90vh] overflow-hidden flex flex-col p-0 sm:p-0">
        <DialogHeader className="px-4 sm:px-6 pt-4 sm:pt-6">
          <DialogTitle>{feed ? `Edit Feed: ${feed.name}` : "New Feed Connector"}</DialogTitle>
        </DialogHeader>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-border overflow-x-auto px-4 sm:px-6 [&::-webkit-scrollbar]:hidden">
          {(["setup", "mapping", "test"] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-2 text-sm font-medium capitalize transition-colors ${tab === t ? "border-b-2 border-accent text-accent" : "text-muted-foreground hover:text-foreground"}`}
              data-testid={`feed-tab-${t}`}
            >
              {t === "setup" ? "Setup" : t === "mapping" ? `Mapping (${mappings.length})` : "Test with Sample"}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
          {/* ── Setup tab ── */}
          {tab === "setup" && (
            <div className="space-y-4 px-1">
              <div className="space-y-1">
                <Label>Feed Name</Label>
                <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Rightmove UK Sync" data-testid="feed-name-input" />
              </div>

              <div className="space-y-2">
                <Label>Ingestion Method</Label>
                <div className="grid grid-cols-3 gap-3">
                  {METHODS.map(m => {
                    const MethodIcon = m.id === "webhook" ? Webhook : m.id === "upload" ? Upload : Globe;
                    return (
                      <button
                        key={m.id}
                        onClick={() => setMethod(m.id)}
                        className={`flex flex-col gap-1 p-3 rounded-lg border text-left transition-all ${method === m.id ? "border-accent bg-accent/5" : "border-border hover:border-accent/50"}`}
                        data-testid={`method-${m.id}`}
                      >
                        <MethodIcon className={`w-4 h-4 ${method === m.id ? "text-accent" : "text-muted-foreground"}`} />
                        <span className="text-sm font-medium">{m.label}</span>
                        <span className="text-xs text-muted-foreground leading-tight">{m.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <Label>Mapping Preset</Label>
                <select
                  value={preset}
                  onChange={e => handlePresetChange(e.target.value)}
                  className="w-full h-9 px-3 text-sm rounded-md border border-input bg-background focus:outline-none"
                  data-testid="preset-select"
                >
                  {PRESETS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                </select>
                {loadingPreset && <p className="text-xs text-muted-foreground">Loading preset mappings...</p>}
              </div>

              {method === "api_pull" && (
                <div className="space-y-3 border border-border rounded-lg p-4">
                  <h3 className="font-medium text-sm">API Pull Configuration</h3>
                  <div className="space-y-1">
                    <Label className="text-xs">Source URL</Label>
                    <Input value={apiUrl} onChange={e => setApiUrl(e.target.value)} placeholder="https://api.source.com/listings" data-testid="api-url-input" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">JSON Path to Array <span className="text-muted-foreground">(optional)</span></Label>
                    <Input value={apiPath} onChange={e => setApiPath(e.target.value)} placeholder="data.listings" className="font-mono text-xs" />
                    <p className="text-[11px] text-muted-foreground">Dot-notation path to the records array (e.g. data.listings). Leave blank for root array.</p>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Request Headers <span className="text-muted-foreground">(JSON)</span></Label>
                    <textarea
                      value={apiHeaders}
                      onChange={e => setApiHeaders(e.target.value)}
                      rows={3}
                      placeholder='{"Authorization": "Bearer token"}'
                      className="w-full px-3 py-2 text-xs font-mono rounded-md border border-input bg-background resize-none focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between py-2 border-t border-border">
                <div>
                  <p className="text-sm font-medium">Feed Enabled</p>
                  <p className="text-xs text-muted-foreground">Accept data via this feed</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEnabled((p: boolean) => !p)}
                  className={`relative w-10 h-5 rounded-full transition-colors ${enabled ? "bg-accent" : "bg-muted"}`}
                  data-testid="feed-enabled-toggle"
                >
                  <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${enabled ? "translate-x-5" : ""}`} />
                </button>
              </div>
            </div>
          )}

          {/* ── Mapping tab ── */}
          {tab === "mapping" && (
            <div className="px-1 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Field Mappings</p>
                  <p className="text-xs text-muted-foreground">Map source fields to CRM property fields</p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => loadPreset(preset)} disabled={loadingPreset}>
                    {loadingPreset ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                    <span className="ml-1.5">Reset to Preset</span>
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setMappings(p => [...p, { ...DEFAULT_MAPPING }])} data-testid="add-mapping-btn">
                    <Plus className="w-3 h-3 mr-1" /> Add Row
                  </Button>
                </div>
              </div>

              {/* Column headers */}
              <div className="grid grid-cols-[1fr_16px_1fr_120px_24px] gap-2 px-0 text-xs text-muted-foreground font-medium pb-1 border-b border-border">
                <span>Source Field</span>
                <span />
                <span>CRM Field</span>
                <span>Transform</span>
                <span />
              </div>

              {mappings.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground text-sm">
                  No mappings yet. Select a preset or add rows manually.
                </div>
              ) : (
                mappings.map((row, i) => (
                  <MappingRow
                    key={i}
                    row={row}
                    idx={i}
                    crmFields={customFields}
                    onChange={r => setMappings(p => p.map((x, j) => j === i ? r : x))}
                    onRemove={() => setMappings(p => p.filter((_, j) => j !== i))}
                  />
                ))
              )}
            </div>
          )}

          {/* ── Test tab ── */}
          {tab === "test" && (
            <div className="px-1 space-y-4">
              <div className="space-y-1">
                <Label className="text-sm font-medium">Sample Record (JSON)</Label>
                <p className="text-xs text-muted-foreground">Paste a single record or array of up to 5 records to preview how the mapping transforms them.</p>
                <textarea
                  value={testInput}
                  onChange={e => setTestInput(e.target.value)}
                  rows={8}
                  className="w-full px-3 py-2 text-xs font-mono rounded-md border border-input bg-background resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                  data-testid="test-sample-input"
                />
              </div>
              <Button onClick={handleTest} disabled={testing || !feed} data-testid="run-test-btn" className="bg-accent hover:bg-accent/90 text-white">
                {testing ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Play className="w-4 h-4 mr-2" />}
                {feed ? "Run Test" : "Save feed first"}
              </Button>

              {testResults.length > 0 && (
                <div className="space-y-3">
                  <p className="text-sm font-medium">Test Results ({testResults.length} record{testResults.length !== 1 ? "s" : ""})</p>
                  {testResults.map((res, i) => (
                    <div key={i} className={`rounded-lg border p-4 space-y-2 ${res.error ? "border-destructive/50 bg-destructive/5" : "border-border"}`}>
                      <div className="flex items-center gap-2">
                        {res.error ? <XCircle className="w-4 h-4 text-destructive" /> : <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                        <span className="text-sm font-medium">Record {i + 1}</span>
                        {res.error && <span className="text-xs text-destructive">{res.error}</span>}
                      </div>
                      {res.output && (
                        <div className="grid grid-cols-2 gap-x-6 gap-y-1">
                          {Object.entries(res.output).filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => (
                            <div key={k} className="flex gap-2 text-xs">
                              <span className="text-muted-foreground font-mono w-24 flex-shrink-0">{k}:</span>
                              <span className="font-medium truncate">{typeof v === "object" ? JSON.stringify(v) : String(v)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="border-t border-border pt-4 px-4 sm:px-6 pb-4 sm:pb-6 flex justify-end gap-3 flex-shrink-0">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving} className="bg-accent hover:bg-accent/90 text-white" data-testid="save-feed-btn">
            {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            {feed ? "Update Feed" : "Create Feed"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
