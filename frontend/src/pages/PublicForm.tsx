// Public lead capture form — embeddable, no authentication required
import React, { useState, useEffect } from "react";
import { Building2, CheckCircle, Send } from "lucide-react";
import { api } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function PublicForm() {
  const [form, setForm] = useState({
    name: "", email: "", phone: "",
    budget_min: "", budget_max: "",
    preferred_type: "", preferred_location: "",
    preferred_bedrooms: "", notes: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const body: any = { ...form };
      if (body.budget_min) body.budget_min = parseFloat(body.budget_min);
      else delete body.budget_min;
      if (body.budget_max) body.budget_max = parseFloat(body.budget_max);
      else delete body.budget_max;
      if (body.preferred_bedrooms) body.preferred_bedrooms = parseInt(body.preferred_bedrooms);
      else delete body.preferred_bedrooms;
      if (!body.preferred_type) delete body.preferred_type;
      if (!body.preferred_location) delete body.preferred_location;
      if (!body.notes) delete body.notes;

      await api.post("/api/public/lead-capture", body);
      setSuccess(true);
    } catch {
      setError("Submission failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-8">
        <div className="max-w-md w-full text-center animate-fade-in">
          <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-10 h-10 text-emerald-500" />
          </div>
          <h2 className="text-2xl font-bold font-heading mb-3">Thank you!</h2>
          <p className="text-muted-foreground mb-6">
            We've received your inquiry and one of our agents will contact you shortly.
          </p>
          <Button
            variant="outline"
            onClick={() => { setSuccess(false); setForm({ name: "", email: "", phone: "", budget_min: "", budget_max: "", preferred_type: "", preferred_location: "", preferred_bedrooms: "", notes: "" }); }}
            data-testid="submit-another-btn"
          >
            Submit Another Inquiry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[hsl(222,47%,11%)] to-[hsl(222,47%,20%)] flex items-center justify-center p-6">
      <div className="w-full max-w-lg">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-4">
            <div className="w-12 h-12 bg-accent rounded-xl flex items-center justify-center">
              <Building2 className="w-7 h-7 text-white" />
            </div>
            <span className="text-white font-bold text-2xl font-heading">PropNex</span>
          </div>
          <h1 className="text-3xl font-black text-white font-heading mb-2">Find Your Dream Property</h1>
          <p className="text-white/60">Fill in your details and we'll match you with the perfect property.</p>
        </div>

        {/* Form */}
        <div className="bg-background rounded-2xl p-8 shadow-2xl animate-fade-in">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 space-y-1.5">
                <Label>Full Name *</Label>
                <Input
                  placeholder="John Smith"
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  required
                  data-testid="public-name"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input
                  type="email"
                  placeholder="john@example.com"
                  value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  data-testid="public-email"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input
                  placeholder="+1-555-0100"
                  value={form.phone}
                  onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                  data-testid="public-phone"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Min Budget ($)</Label>
                <Input
                  type="number"
                  placeholder="500,000"
                  value={form.budget_min}
                  onChange={e => setForm(f => ({ ...f, budget_min: e.target.value }))}
                  data-testid="public-budget-min"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Max Budget ($)</Label>
                <Input
                  type="number"
                  placeholder="1,000,000"
                  value={form.budget_max}
                  onChange={e => setForm(f => ({ ...f, budget_max: e.target.value }))}
                  data-testid="public-budget-max"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Property Type</Label>
                <Select value={form.preferred_type} onValueChange={v => setForm(f => ({ ...f, preferred_type: v }))}>
                  <SelectTrigger data-testid="public-prop-type"><SelectValue placeholder="Any type" /></SelectTrigger>
                  <SelectContent>
                    {["house", "apartment", "condo", "commercial", "land"].map(t => (
                      <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Preferred Location</Label>
                <Input
                  placeholder="e.g. San Francisco"
                  value={form.preferred_location}
                  onChange={e => setForm(f => ({ ...f, preferred_location: e.target.value }))}
                  data-testid="public-location"
                />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label>Additional Notes</Label>
                <textarea
                  className="w-full border border-input rounded-md p-3 text-sm bg-transparent min-h-20 resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="Tell us more about your requirements..."
                  value={form.notes}
                  onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                  data-testid="public-notes"
                />
              </div>
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button
              type="submit"
              className="w-full bg-accent hover:bg-accent/90 text-white h-12 text-base font-semibold"
              disabled={submitting}
              data-testid="public-submit-btn"
            >
              {submitting ? "Submitting..." : <>
                <Send className="w-4 h-4 mr-2" /> Submit Inquiry
              </>}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
