// Login / Register page — modern earthy design + i18n
import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Building2, Eye, EyeOff, Chrome, Zap } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { LanguageSelector } from "@/components/LanguageSelector";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

interface LoginProps {
  defaultTab?: "login" | "register";
}

export default function Login({ defaultTab = "login" }: LoginProps) {
  const { user, login, signup, googleAuth, loading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useTranslation();
  const [tab, setTab] = useState<"login" | "register">(defaultTab);
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({ name: "", email: "", password: "" });

  const DEMO_ACCOUNTS = [
    { label: t("auth.demo_admin"), email: "admin@propnex.com", password: "admin123", color: "bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500/20" },
    { label: t("auth.demo_manager"), email: "manager@propnex.com", password: "admin123", color: "bg-blue-500/10 border-blue-500/30 text-blue-600 dark:text-blue-400 hover:bg-blue-500/20" },
    { label: t("auth.demo_agent"), email: "agent1@propnex.com", password: "admin123", color: "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20" },
  ];

  const handleQuickLogin = async (email: string, password: string) => {
    setSubmitting(true);
    try {
      await login(email, password);
      navigate("/dashboard", { replace: true });
    } catch (err: any) {
      const msg = err?.response?.data?.detail || t("auth.login_error");
      toast({ title: "Error", description: msg, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (!loading && user) navigate("/dashboard", { replace: true });
  }, [user, loading, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (tab === "login") {
        await login(form.email, form.password);
      } else {
        await signup(form.name, form.email, form.password);
      }
      navigate("/dashboard", { replace: true });
    } catch (err: any) {
      const msg = err?.response?.data?.detail || t("auth.auth_error");
      toast({ title: "Error", description: msg, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-[hsl(40,20%,98%)] dark:bg-background">
      {/* Left - Branding */}
      <div className="hidden lg:flex flex-col justify-between w-1/2 bg-[hsl(175,90%,10%)] dark:bg-[hsl(20,14%,8%)] p-12 relative overflow-hidden">
        {/* Particle-like decorative elements */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-20 left-10 w-64 h-64 bg-white/5 rounded-full blur-3xl animate-float" />
          <div className="absolute bottom-32 right-20 w-48 h-48 bg-[hsl(28,90%,38%)]/10 rounded-full blur-2xl animate-float" style={{ animationDelay: "1s" }} />
          <div className="absolute top-1/2 left-1/3 w-32 h-32 bg-white/3 rounded-full blur-2xl animate-float" style={{ animationDelay: "2s" }} />
          {/* Subtle grid pattern */}
          <div className="absolute inset-0 opacity-[0.03]"
            style={{ backgroundImage: "radial-gradient(circle, white 1px, transparent 1px)", backgroundSize: "32px 32px" }} />
        </div>

        <div className="relative flex items-center gap-3">
          <div className="w-10 h-10 bg-[hsl(28,90%,38%)] rounded-xl flex items-center justify-center shadow-lg">
            <Building2 className="w-6 h-6 text-white" />
          </div>
          <span className="text-white font-bold text-2xl tracking-tight">PropNex CRM</span>
        </div>
        <div className="relative">
          <h1 className="text-5xl font-extrabold text-white leading-tight mb-6 tracking-tight">
            {t("auth.hero_title_1")}<br />
            <span className="text-[hsl(28,90%,55%)]">{t("auth.hero_title_2")}</span>
          </h1>
          <p className="text-white/50 text-lg max-w-sm leading-relaxed">
            {t("auth.hero_desc")}
          </p>
          <div className="mt-10 grid grid-cols-3 gap-6">
            {[
              { value: "15+", label: t("auth.stat_sources") },
              { value: "AI", label: t("auth.stat_ai") },
              { value: "\u221E", label: t("auth.stat_pipeline") },
            ].map(({ value, label }) => (
              <div key={label}>
                <div className="text-3xl font-extrabold text-[hsl(28,90%,55%)] tracking-tight">{value}</div>
                <div className="text-white/40 text-sm mt-1 font-medium">{label}</div>
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-white/25 text-sm">
          &copy; {new Date().getFullYear()} Dashboard CRM. {t("footer.made_with")} <span className="text-red-400">&#10084;</span> {t("footer.by")} Sirko007. {t("footer.rights")}
        </p>
      </div>

      {/* Right - Form */}
      <div className="flex-1 flex flex-col items-center justify-center p-8 relative">
        {/* Language selector top-right */}
        <div className="absolute top-4 right-4">
          <LanguageSelector />
        </div>

        <div className="w-full max-w-sm animate-fade-in">
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center gap-2 mb-8">
            <div className="w-8 h-8 bg-[hsl(175,90%,10%)] dark:bg-[hsl(170,60%,45%)] rounded-xl flex items-center justify-center">
              <Building2 className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-xl tracking-tight">PropNex CRM</span>
          </div>

          <h2 className="text-3xl font-bold tracking-tight mb-1">
            {tab === "login" ? t("auth.welcome_back") : t("auth.create_account")}
          </h2>
          <p className="text-muted-foreground mb-8 text-sm">
            {tab === "login" ? t("auth.sign_in_workspace") : t("auth.get_started")}
          </p>

          {/* Tabs */}
          <div className="flex bg-muted rounded-xl p-1 mb-6" data-testid="auth-tabs">
            <button
              className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-all ${tab === "login" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
              onClick={() => setTab("login")}
              data-testid="tab-login"
            >
              {t("auth.sign_in")}
            </button>
            <button
              className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-all ${tab === "register" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
              onClick={() => setTab("register")}
              data-testid="tab-register"
            >
              {t("auth.register")}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === "register" && (
              <div className="space-y-1.5">
                <Label htmlFor="name">{t("auth.full_name")}</Label>
                <Input
                  id="name"
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="Sarah Chen"
                  required
                  className="rounded-lg"
                  data-testid="input-name"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="email">{t("auth.email")}</Label>
              <Input
                id="email"
                type="email"
                value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                placeholder="you@propnex.com"
                required
                className="rounded-lg"
                data-testid="input-email"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">{t("auth.password")}</Label>
                {tab === "login" && (
                  <Link to="/forgot-password" className="text-xs text-muted-foreground hover:text-foreground underline underline-offset-2" data-testid="forgot-password-link">
                    {t("auth.forgot_password")}
                  </Link>
                )}
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPass ? "text" : "password"}
                  value={form.password}
                  onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                  placeholder="••••••••"
                  required
                  className="rounded-lg"
                  data-testid="input-password"
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowPass(!showPass)}
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <Button
              type="submit"
              className="w-full bg-[hsl(175,90%,10%)] dark:bg-[hsl(170,60%,45%)] hover:opacity-90 rounded-lg font-semibold"
              disabled={submitting}
              data-testid="submit-auth-button"
            >
              {submitting ? t("auth.please_wait") : tab === "login" ? t("auth.sign_in") : t("auth.create_account_btn")}
            </Button>
          </form>

          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs text-muted-foreground">
              <span className="bg-[hsl(40,20%,98%)] dark:bg-background px-2">{t("auth.or_continue")}</span>
            </div>
          </div>

          <Button
            variant="outline"
            className="w-full rounded-lg"
            onClick={googleAuth}
            data-testid="google-auth-button"
          >
            <Chrome className="w-4 h-4 mr-2" />
            {t("auth.google")}
          </Button>

          {tab === "login" && (
            <div className="mt-6">
              <div className="relative mb-4">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-border" /></div>
                <div className="relative flex justify-center text-xs text-muted-foreground">
                  <span className="bg-[hsl(40,20%,98%)] dark:bg-background px-2 flex items-center gap-1"><Zap className="w-3 h-3" /> {t("auth.quick_demo")}</span>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {DEMO_ACCOUNTS.map(acc => (
                  <button
                    key={acc.label}
                    type="button"
                    onClick={() => handleQuickLogin(acc.email, acc.password)}
                    disabled={submitting}
                    className={`py-2.5 px-1 rounded-xl border text-xs font-semibold transition-all ${acc.color}`}
                    data-testid={`quick-login-${acc.label.toLowerCase()}`}
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
