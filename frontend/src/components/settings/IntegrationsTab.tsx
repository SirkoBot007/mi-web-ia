/**
 * IntegrationsTab — self-contained Twilio + Email integration configuration.
 * Extracted from Settings.tsx to keep that file manageable.
 */
import React, { useEffect, useState } from "react";
import { Save, Zap, Eye, EyeOff, AlertCircle, Check, Loader2, MessageSquare } from "lucide-react";
import { api } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

function TemplateList({ templates, showSubject }: { templates: { id: string; name: string; body: string; subject?: string }[]; showSubject?: boolean }) {
  if (!templates.length) return <p className="text-xs text-muted-foreground italic">No templates available.</p>;
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">Templates</p>
      <div className="space-y-2">
        {templates.map(t => (
          <div key={t.id} className="p-3 bg-muted/40 rounded-lg border border-border">
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs font-semibold">{t.name}</p>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono">{t.id}</span>
            </div>
            {showSubject && t.subject && <p className="text-xs text-muted-foreground mb-1"><span className="font-medium text-foreground">Subject:</span> {t.subject}</p>}
            <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">{t.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function IntegrationsTab() {
  const { toast } = useToast();

  const [twilio, setTwilio] = useState({ account_sid: "", auth_token: "", sms_enabled: false, sms_from: "", whatsapp_enabled: false, whatsapp_from: "whatsapp:+14155238886" });
  const [showToken, setShowToken] = useState(false);
  const [savingTwilio, setSavingTwilio] = useState(false);
  const [testingTwilio, setTestingTwilio] = useState(false);
  const [twilioTestResult, setTwilioTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [twilioConfigured, setTwilioConfigured] = useState(false);

  const [email, setEmail] = useState({ provider: "resend", api_key: "", from_email: "", from_name: "PropNex CRM", enabled: false });
  const [showEmailKey, setShowEmailKey] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const [emailTestResult, setEmailTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [emailTemplates, setEmailTemplates] = useState<any[]>([]);

  useEffect(() => {
    api.get("/api/integrations/twilio/config").then(r => {
      const d = r.data;
      setTwilio(p => ({ ...p, account_sid: d.account_sid || "", sms_enabled: !!d.sms_enabled, sms_from: d.sms_from || "", whatsapp_enabled: !!d.whatsapp_enabled, whatsapp_from: d.whatsapp_from || "whatsapp:+14155238886" }));
      setTwilioConfigured(!!d.configured);
    }).catch(() => {});
    api.get("/api/integrations/email/config").then(r => {
      const d = r.data;
      setEmail(p => ({ ...p, provider: d.provider || "resend", from_email: d.from_email || "", from_name: d.from_name || "PropNex CRM", enabled: !!d.enabled }));
      setEmailConfigured(!!d.configured);
    }).catch(() => {});
    api.get("/api/integrations/email/templates").then(r => setEmailTemplates(r.data.templates || [])).catch(() => {});
  }, []);

  const handleSaveTwilio = async () => {
    setSavingTwilio(true);
    try {
      await api.post("/api/integrations/twilio/config", twilio);
      if (twilio.account_sid && twilio.auth_token) setTwilioConfigured(true);
      toast({ title: "Twilio configuration saved" });
    } catch (err: any) {
      toast({ title: "Save failed", description: err?.response?.data?.detail || "Error", variant: "destructive" });
    } finally { setSavingTwilio(false); }
  };

  const handleTestTwilio = async () => {
    setTestingTwilio(true); setTwilioTestResult(null);
    try {
      const res = await api.post("/api/integrations/twilio/test");
      setTwilioTestResult({ ok: true, message: `Connected: ${res.data.account_name} (${res.data.account_status})` });
    } catch (err: any) {
      setTwilioTestResult({ ok: false, message: err?.response?.data?.detail || "Connection failed" });
    } finally { setTestingTwilio(false); }
  };

  const handleSaveEmail = async () => {
    setSavingEmail(true);
    try {
      await api.post("/api/integrations/email/config", email);
      if (email.api_key) setEmailConfigured(true);
      toast({ title: "Email configuration saved" });
    } catch (err: any) {
      toast({ title: "Save failed", description: err?.response?.data?.detail || "Error", variant: "destructive" });
    } finally { setSavingEmail(false); }
  };

  const handleTestEmail = async () => {
    setTestingEmail(true); setEmailTestResult(null);
    try {
      const res = await api.post("/api/integrations/email/test", { provider: email.provider, api_key: email.api_key || undefined });
      setEmailTestResult({ ok: true, message: res.data.message });
    } catch (err: any) {
      setEmailTestResult({ ok: false, message: err?.response?.data?.detail || "Connection failed" });
    } finally { setTestingEmail(false); }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Twilio Card */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-blue-500" />
              <div><h3 className="font-bold text-sm">Twilio</h3><p className="text-xs text-muted-foreground">SMS & WhatsApp</p></div>
            </div>
            {twilioConfigured
              ? <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 font-medium flex items-center gap-1"><Check className="w-3 h-3" />Connected</span>
              : <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">Not configured</span>}
          </div>
          <div className="space-y-2">
            <div className="space-y-1">
              <Label className="text-xs">Account SID</Label>
              <Input value={twilio.account_sid} onChange={e => setTwilio(p => ({ ...p, account_sid: e.target.value }))} placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" className="h-8 text-sm" data-testid="twilio-account-sid" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Auth Token</Label>
              <div className="relative">
                <Input type={showToken ? "text" : "password"} value={twilio.auth_token} onChange={e => setTwilio(p => ({ ...p, auth_token: e.target.value }))} placeholder={twilioConfigured ? "•••••••••• (stored)" : "Enter auth token"} className="h-8 text-sm pr-9" data-testid="twilio-auth-token" />
                <button type="button" onClick={() => setShowToken(p => !p)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground">{showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}</button>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={handleTestTwilio} disabled={testingTwilio || !twilio.account_sid} className="h-8 text-xs" data-testid="test-twilio-btn">{testingTwilio ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Zap className="w-3 h-3 mr-1" />}Test</Button>
            <Button size="sm" className="bg-accent hover:bg-accent/90 text-white h-8 text-xs" onClick={handleSaveTwilio} disabled={savingTwilio} data-testid="save-twilio-btn">{savingTwilio ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Save className="w-3 h-3 mr-1" />}Save</Button>
          </div>
          {twilioTestResult && <p className={`text-xs flex items-center gap-1 ${twilioTestResult.ok ? "text-emerald-600" : "text-destructive"}`}>{twilioTestResult.ok ? <Check className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}{twilioTestResult.message}</p>}
        </Card>

        {/* Email Card */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-purple-500" />
              <div><h3 className="font-bold text-sm">Email</h3><p className="text-xs text-muted-foreground">SendGrid or Resend</p></div>
            </div>
            {emailConfigured
              ? <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 font-medium flex items-center gap-1"><Check className="w-3 h-3" />Connected</span>
              : <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">Not configured</span>}
          </div>
          <div className="space-y-2">
            <div className="space-y-1">
              <Label className="text-xs">Provider</Label>
              <Select value={email.provider} onValueChange={v => setEmail(p => ({ ...p, provider: v }))}>
                <SelectTrigger className="h-8 text-sm" data-testid="email-provider-select"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="resend">Resend</SelectItem><SelectItem value="sendgrid">SendGrid</SelectItem></SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">API Key</Label>
              <div className="relative">
                <Input type={showEmailKey ? "text" : "password"} value={email.api_key} onChange={e => setEmail(p => ({ ...p, api_key: e.target.value }))} placeholder={emailConfigured ? "•••••••••• (stored)" : email.provider === "resend" ? "re_..." : "SG...."} className="h-8 text-sm pr-9" data-testid="email-api-key" />
                <button type="button" onClick={() => setShowEmailKey(p => !p)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground">{showEmailKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}</button>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={handleTestEmail} disabled={testingEmail || (!email.api_key && !emailConfigured)} className="h-8 text-xs" data-testid="test-email-btn">{testingEmail ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Zap className="w-3 h-3 mr-1" />}Test</Button>
            <Button size="sm" className="bg-accent hover:bg-accent/90 text-white h-8 text-xs" onClick={handleSaveEmail} disabled={savingEmail} data-testid="save-email-btn">{savingEmail ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Save className="w-3 h-3 mr-1" />}Save</Button>
          </div>
          {emailTestResult && <p className={`text-xs flex items-center gap-1 ${emailTestResult.ok ? "text-emerald-600" : "text-destructive"}`}>{emailTestResult.ok ? <Check className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}{emailTestResult.message}</p>}
        </Card>
      </div>

      {/* Channel Sub-Tabs */}
      <Tabs defaultValue="sms">
        <TabsList className="grid grid-cols-3 w-full max-w-xs">
          <TabsTrigger value="sms" className="text-xs" data-testid="ch-tab-sms">SMS</TabsTrigger>
          <TabsTrigger value="whatsapp" className="text-xs" data-testid="ch-tab-whatsapp">WhatsApp</TabsTrigger>
          <TabsTrigger value="email" className="text-xs" data-testid="ch-tab-email">Email</TabsTrigger>
        </TabsList>
        <TabsContent value="sms">
          <Card className="p-5 space-y-4 mt-2">
            <div className="flex items-center justify-between"><span className="text-sm font-semibold">SMS</span><button onClick={() => setTwilio(p => ({ ...p, sms_enabled: !p.sms_enabled }))} className={`relative w-10 h-5 rounded-full transition-colors ${twilio.sms_enabled ? "bg-accent" : "bg-muted"}`} data-testid="sms-toggle"><span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${twilio.sms_enabled ? "translate-x-5" : ""}`} /></button></div>
            <div className="space-y-1"><Label className="text-xs">From Number <span className="text-muted-foreground font-normal">(E.164)</span></Label><Input value={twilio.sms_from} onChange={e => setTwilio(p => ({ ...p, sms_from: e.target.value }))} placeholder="+12025551234" disabled={!twilio.sms_enabled} className="h-8 text-sm" data-testid="sms-from-number" /></div>
            <TemplateList templates={[{id:"followup",name:"Follow-up",body:"Hi {lead_name}, this is {agent_name} from {company}. Just following up on your property enquiry. Are you available for a quick call? 🏠"},{id:"viewing",name:"Viewing Confirmation",body:"Hi {lead_name}, your viewing at {property_address} is confirmed for {date} at {time}. — {agent_name}, {company}"},{id:"new_listing",name:"New Listing Alert",body:"Hi {lead_name}, we just listed a property matching your criteria! Reach out to {agent_name} at {company} 🔑"}]} />
            <Button size="sm" className="bg-accent hover:bg-accent/90 text-white h-8 text-xs" onClick={handleSaveTwilio} disabled={savingTwilio}><Save className="w-3 h-3 mr-1" />Save SMS</Button>
          </Card>
        </TabsContent>
        <TabsContent value="whatsapp">
          <Card className="p-5 space-y-4 mt-2">
            <div className="flex items-center justify-between"><span className="text-sm font-semibold">WhatsApp</span><button onClick={() => setTwilio(p => ({ ...p, whatsapp_enabled: !p.whatsapp_enabled }))} className={`relative w-10 h-5 rounded-full transition-colors ${twilio.whatsapp_enabled ? "bg-emerald-500" : "bg-muted"}`} data-testid="whatsapp-toggle"><span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${twilio.whatsapp_enabled ? "translate-x-5" : ""}`} /></button></div>
            <div className="space-y-1"><Label className="text-xs">From Number</Label><Input value={twilio.whatsapp_from} onChange={e => setTwilio(p => ({ ...p, whatsapp_from: e.target.value }))} placeholder="whatsapp:+14155238886" disabled={!twilio.whatsapp_enabled} className="h-8 text-sm" data-testid="whatsapp-from-number" /></div>
            <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg"><p className="text-xs font-semibold text-amber-800 dark:text-amber-400 mb-1">Sandbox Setup</p><p className="text-xs text-amber-700 dark:text-amber-500">Recipients must opt-in by texting <code className="font-mono bg-amber-100 dark:bg-amber-900 px-1 rounded">join &lt;sandbox-code&gt;</code> to +1 415 523 8886.</p></div>
            <TemplateList templates={[{id:"welcome",name:"Welcome Message",body:"Welcome to {company}, {lead_name}! 👋 I'm {agent_name}, your dedicated property consultant."},{id:"followup",name:"Follow-up",body:"Hi {lead_name}, {agent_name} from {company} here 👋 Just checking in on your property search 🏠"}]} />
            <Button size="sm" className="bg-accent hover:bg-accent/90 text-white h-8 text-xs" onClick={handleSaveTwilio} disabled={savingTwilio}><Save className="w-3 h-3 mr-1" />Save WhatsApp</Button>
          </Card>
        </TabsContent>
        <TabsContent value="email">
          <Card className="p-5 space-y-4 mt-2">
            <div className="flex items-center justify-between"><span className="text-sm font-semibold">Email</span><button onClick={() => setEmail(p => ({ ...p, enabled: !p.enabled }))} className={`relative w-10 h-5 rounded-full transition-colors ${email.enabled ? "bg-purple-500" : "bg-muted"}`} data-testid="email-toggle"><span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${email.enabled ? "translate-x-5" : ""}`} /></button></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1"><Label className="text-xs">From Email</Label><Input value={email.from_email} onChange={e => setEmail(p => ({ ...p, from_email: e.target.value }))} placeholder="noreply@yourco.com" disabled={!email.enabled} className="h-8 text-sm" data-testid="email-from-address" /></div>
              <div className="space-y-1"><Label className="text-xs">From Name</Label><Input value={email.from_name} onChange={e => setEmail(p => ({ ...p, from_name: e.target.value }))} placeholder="PropNex CRM" disabled={!email.enabled} className="h-8 text-sm" data-testid="email-from-name" /></div>
            </div>
            <TemplateList templates={emailTemplates.map(t => ({ ...t }))} showSubject />
            <Button size="sm" className="bg-accent hover:bg-accent/90 text-white h-8 text-xs" onClick={handleSaveEmail} disabled={savingEmail} data-testid="save-email-channel-btn"><Save className="w-3 h-3 mr-1" />Save Email</Button>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
