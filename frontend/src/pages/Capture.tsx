// Public lead capture form — no auth, no sidebar, embeddable standalone page
import React, { useEffect, useState } from "react";
import { Building2, CheckCircle2, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const API_BASE = import.meta.env.REACT_APP_BACKEND_URL || window.location.origin;

const PROPERTY_TYPES = ["House", "Apartment", "Condo", "Commercial", "Land", "Any"];
const TIMELINES = ["ASAP", "1–3 months", "3–6 months", "6–12 months", "Just browsing"];

export default function Capture() {
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "", email: "", phone: "",
    interest: "", budget_min: "", budget_max: "",
    timeline: "", notes: "",
  });

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { setError("Name is required."); return; }
    setLoading(true); setError("");
    try {
      const body: any = {
        name: form.name,
        email: form.email || null,
        phone: form.phone || null,
        interest: form.interest || null,
        preferred_type: form.interest?.toLowerCase() || null,
        budget_min: form.budget_min ? parseFloat(form.budget_min) * 1000 : null,
        budget_max: form.budget_max ? parseFloat(form.budget_max) * 1000 : null,
        timeline: form.timeline || null,
        notes: form.notes || null,
      };
      const res = await fetch(`${API_BASE}/api/public/lead-capture`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Submission failed");
      setSubmitted(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        {/* Brand */}
        <div className="flex items-center gap-3 mb-8 justify-center">
          <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center">
            <Building2 className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="text-white font-bold text-xl leading-none font-heading">PropNex</div>
            <div className="text-slate-400 text-xs">Real Estate</div>
          </div>
        </div>

        {submitted ? (
          /* ── Success State ── */
          <Card className="p-8 text-center bg-slate-800/60 border-slate-700 backdrop-blur-sm">
            <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8 text-emerald-400" />
            </div>
            <h2 className="text-2xl font-bold text-white font-heading mb-2">Thank you!</h2>
            <p className="text-slate-300 mb-1">We've received your enquiry.</p>
            <p className="text-slate-400 text-sm">One of our agents will be in touch shortly.</p>
            <Button
              className="mt-6 bg-blue-500 hover:bg-blue-600 text-white"
              onClick={() => { setSubmitted(false); setForm({ name: "", email: "", phone: "", interest: "", budget_min: "", budget_max: "", timeline: "", notes: "" }); }}
            >
              Submit another
            </Button>
          </Card>
        ) : (
          /* ── Form ── */
          <Card className="p-8 bg-slate-800/60 border-slate-700 backdrop-blur-sm" data-testid="capture-form">
            <div className="mb-6">
              <h1 className="text-2xl font-bold text-white font-heading">Find Your Dream Property</h1>
              <p className="text-slate-400 text-sm mt-1">Fill in your details and we'll match you with the perfect property.</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2 space-y-1.5">
                  <Label className="text-slate-300 text-sm">Full Name *</Label>
                  <Input placeholder="Your name" value={form.name} onChange={set("name")} required
                    className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500"
                    data-testid="capture-name" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-slate-300 text-sm">Email</Label>
                  <Input type="email" placeholder="you@email.com" value={form.email} onChange={set("email")}
                    className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500"
                    data-testid="capture-email" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-slate-300 text-sm">Phone</Label>
                  <Input placeholder="+1 555 0000" value={form.phone} onChange={set("phone")}
                    className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500"
                    data-testid="capture-phone" />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-slate-300 text-sm">Property Interest</Label>
                <Select value={form.interest} onValueChange={v => setForm(f => ({ ...f, interest: v }))}>
                  <SelectTrigger className="bg-slate-700/50 border-slate-600 text-white" data-testid="capture-interest">
                    <SelectValue placeholder="Select property type" />
                  </SelectTrigger>
                  <SelectContent>
                    {PROPERTY_TYPES.map(t => <SelectItem key={t} value={t.toLowerCase()}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-slate-300 text-sm">Budget Range (in $K)</Label>
                <div className="flex items-center gap-2">
                  <Input placeholder="Min" type="number" value={form.budget_min} onChange={set("budget_min")}
                    className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500"
                    data-testid="capture-budget-min" />
                  <span className="text-slate-400 flex-shrink-0">–</span>
                  <Input placeholder="Max" type="number" value={form.budget_max} onChange={set("budget_max")}
                    className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500"
                    data-testid="capture-budget-max" />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-slate-300 text-sm">Timeline</Label>
                <Select value={form.timeline} onValueChange={v => setForm(f => ({ ...f, timeline: v }))}>
                  <SelectTrigger className="bg-slate-700/50 border-slate-600 text-white" data-testid="capture-timeline">
                    <SelectValue placeholder="When are you looking to buy?" />
                  </SelectTrigger>
                  <SelectContent>
                    {TIMELINES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-slate-300 text-sm">Additional Notes</Label>
                <textarea
                  placeholder="Any specific requirements, preferred neighborhoods, etc."
                  value={form.notes}
                  onChange={set("notes")}
                  rows={3}
                  className="w-full bg-slate-700/50 border border-slate-600 rounded-md px-3 py-2 text-white placeholder:text-slate-500 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                  data-testid="capture-notes"
                />
              </div>

              {error && <p className="text-red-400 text-sm" data-testid="capture-error">{error}</p>}

              <Button
                type="submit"
                disabled={loading}
                className="w-full bg-blue-500 hover:bg-blue-600 text-white font-semibold h-11"
                data-testid="capture-submit"
              >
                {loading ? "Submitting..." : "Submit Enquiry"}
              </Button>
            </form>
          </Card>
        )}

        <p className="text-center text-slate-500 text-xs mt-4">
          Powered by PropNex CRM
        </p>
      </div>
    </div>
  );
}
