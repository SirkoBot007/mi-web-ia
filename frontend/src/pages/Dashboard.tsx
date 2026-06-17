// Dashboard — role-specific KPIs, 3 charts, recent leads & activities (i18n-enabled)
import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, LineChart, Line, CartesianGrid,
} from "recharts";
import { Users, Home, TrendingUp, AlertCircle, ArrowUpRight, Plus, Trophy, UserCheck, PlayCircle, RotateCcw } from "lucide-react";
import Layout from "@/components/Layout";
import { useAuth, api } from "@/contexts/AuthContext";
import { useTour } from "@/contexts/TourContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getCurrencySymbol, STATUS_COLORS } from "@/lib/constants";

const SOURCE_COLORS = ["#042F2E", "#B45309", "#059669", "#7C3AED", "#DC2626", "#0891B2"];

function StatCard({ label, value, sub, icon: Icon, color, onClick }: {
  label: string; value: string | number; sub?: string; icon: React.ElementType; color: string; onClick?: () => void;
}) {
  return (
    <Card className={`p-5 sm:p-6 border border-border transition-all duration-200 animate-fade-in hover:shadow-md hover:-translate-y-0.5 ${onClick ? "cursor-pointer" : ""}`}
      onClick={onClick} data-testid={`stat-${label.toLowerCase().replace(/\s+/g, "-")}`}>
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <p className="text-xs sm:text-sm text-muted-foreground font-medium">{label}</p>
          <p className="text-2xl sm:text-3xl font-extrabold mt-1.5 truncate tracking-tight">{value}</p>
          {sub && <p className="text-xs text-muted-foreground mt-1 hidden sm:block">{sub}</p>}
        </div>
        <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center flex-shrink-0 ml-2 ${color}`}>
          <Icon className="w-5 h-5 text-white" />
        </div>
      </div>
    </Card>
  );
}

function LeadRow({ lead, t }: { lead: any; t: any }) {
  const navigate = useNavigate();
  const statusColors: Record<string, string> = {
    new: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
    contacted: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
    qualified: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
    negotiating: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
    won: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
    lost: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  };
  return (
    <div className="flex items-center justify-between py-3 hover:bg-muted/50 px-3 -mx-3 rounded-lg cursor-pointer transition-all duration-150"
      onClick={() => navigate(`/leads/${lead.lead_id}`)}>
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-[hsl(175,90%,10%)]/10 dark:bg-[hsl(170,60%,45%)]/10 flex items-center justify-center text-[hsl(175,90%,10%)] dark:text-[hsl(170,60%,45%)] font-bold text-sm">
          {lead.name[0]}
        </div>
        <div>
          <p className="font-semibold text-sm">{lead.name}</p>
          <p className="text-xs text-muted-foreground">{lead.source ? lead.source.replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase()) : ""}</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {lead.ai_grade && <span className="text-xs font-extrabold text-[hsl(28,90%,38%)]">{lead.ai_grade}</span>}
        {lead.ai_score != null && !lead.ai_grade && <span className="text-xs font-bold text-[hsl(28,90%,38%)]">{lead.ai_score}</span>}
        <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium capitalize ${statusColors[lead.status] || "bg-gray-100 text-gray-700"}`}>
          {lead.status}
        </span>
      </div>
    </div>
  );
}

function useDashboardConfig(role: string | undefined, stats: any, sym: string, t: any) {
  if (role === "agent") return {
    heading: t("dashboard.my_performance"),
    kpis: [
      { label: t("dashboard.my_leads"), value: stats?.total_leads ?? 0, sub: t("dashboard.this_week", { count: stats?.new_leads_this_week ?? 0 }), icon: Users, color: "bg-blue-500" },
      { label: t("dashboard.my_wins"), value: stats?.my_won_leads ?? 0, sub: t("dashboard.conversion", { rate: stats?.conversion_rate ?? 0 }), icon: Trophy, color: "bg-emerald-500" },
      { label: t("dashboard.pipeline_value"), value: `${sym}${((stats?.pipeline_value ?? 0) / 1000000).toFixed(1)}M`, sub: t("dashboard.active_deals"), icon: TrendingUp, color: "bg-purple-500" },
      { label: t("dashboard.overdue_tasks"), value: stats?.overdue_tasks ?? 0, sub: t("dashboard.total_pending", { count: stats?.pending_tasks ?? 0 }), icon: AlertCircle, color: (stats?.overdue_tasks > 0) ? "bg-red-500" : "bg-orange-500" },
    ],
  };
  if (role === "manager") return {
    heading: t("dashboard.team_overview"),
    kpis: [
      { label: t("dashboard.team_leads"), value: stats?.total_leads ?? 0, sub: t("dashboard.this_week", { count: stats?.new_leads_this_week ?? 0 }), icon: Users, color: "bg-blue-500" },
      { label: t("dashboard.team_won"), value: stats?.team_won_leads ?? 0, sub: t("dashboard.active_agents", { count: stats?.team_member_count ?? 0 }), icon: UserCheck, color: "bg-emerald-500" },
      { label: t("dashboard.pipeline_value"), value: `${sym}${((stats?.pipeline_value ?? 0) / 1000000).toFixed(1)}M`, sub: t("dashboard.active_deals"), icon: TrendingUp, color: "bg-purple-500" },
      { label: t("dashboard.overdue_tasks"), value: stats?.overdue_tasks ?? 0, sub: t("dashboard.pending", { count: stats?.pending_tasks ?? 0 }), icon: AlertCircle, color: (stats?.overdue_tasks > 0) ? "bg-red-500" : "bg-orange-500" },
    ],
  };
  return {
    heading: t("dashboard.company_overview"),
    kpis: [
      { label: t("dashboard.total_leads"), value: stats?.total_leads ?? 0, sub: t("dashboard.this_week", { count: stats?.new_leads_this_week ?? 0 }), icon: Users, color: "bg-blue-500" },
      { label: t("dashboard.available_properties"), value: stats?.available_properties ?? 0, sub: t("dashboard.total", { count: stats?.total_properties ?? 0 }), icon: Home, color: "bg-emerald-500" },
      { label: t("dashboard.pipeline_value"), value: `${sym}${((stats?.pipeline_value ?? 0) / 1000000).toFixed(1)}M`, sub: t("dashboard.active_deals"), icon: TrendingUp, color: "bg-purple-500" },
      { label: t("dashboard.overdue_tasks"), value: stats?.overdue_tasks ?? 0, sub: t("dashboard.total_pending", { count: stats?.pending_tasks ?? 0 }), icon: AlertCircle, color: (stats?.overdue_tasks > 0) ? "bg-red-500" : "bg-orange-500" },
    ],
  };
}

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { startTour, restartTour, hasCompleted } = useTour();
  const sym = getCurrencySymbol();
  const [stats, setStats] = useState<any>(null);
  const [weeklyData, setWeeklyData] = useState<any[]>([]);
  const [teamData, setTeamData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const requests: Promise<any>[] = [
      api.get("/api/dashboard/stats"),
      api.get("/api/dashboard/weekly-trend"),
    ];
    if (user?.role === "manager") {
      requests.push(api.get("/api/users/team-stats").catch(() => ({ data: { team: [] } })));
    }
    Promise.all(requests).then(([s, w, t]) => {
      setStats(s.data);
      setWeeklyData(w.data);
      if (t) setTeamData(t.data.team?.slice(0, 5) || []);
    }).catch(console.error).finally(() => setLoading(false));
  }, [user]);

  if (!user) return null;

  const { heading, kpis } = useDashboardConfig(user.role, stats, sym, t);

  const statusData = useMemo(() => stats ? Object.entries(stats.status_breakdown || {}).map(([k, v]) => ({
    name: k.charAt(0).toUpperCase() + k.slice(1), value: v as number,
  })) : [], [stats?.status_breakdown]);
  const sourceData = useMemo(() => stats ? Object.entries(stats.source_breakdown || {}).map(([k, v]) => ({
    name: k.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase()), value: v as number,
  })) : [], [stats?.source_breakdown]);

  return (
    <Layout title={`${heading} — ${user.name?.split(" ")[0]}`}>
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-36 animate-shimmer rounded-xl" />)}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Demo Mode Banner */}
          {!hasCompleted ? (
            <div
              className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[hsl(175,90%,10%)] to-[hsl(175,60%,18%)] dark:from-[hsl(170,60%,30%)] dark:to-[hsl(170,40%,20%)] px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
              data-testid="demo-banner"
            >
              <div className="absolute inset-0 opacity-[0.05]"
                style={{ backgroundImage: "radial-gradient(circle at 20% 50%, white 1px, transparent 1px), radial-gradient(circle at 80% 20%, white 1px, transparent 1px)", backgroundSize: "40px 40px" }} />
              <div className="relative flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                  <PlayCircle className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-white font-bold text-sm">{t("dashboard.interactive_tour")}</p>
                  <p className="text-white/60 text-xs">{t("dashboard.tour_desc")}</p>
                </div>
              </div>
              <Button
                onClick={startTour}
                className="relative bg-white text-[hsl(175,90%,10%)] hover:bg-white/90 font-bold text-sm px-5 py-2 h-9 flex-shrink-0 w-full sm:w-auto rounded-lg"
                data-testid="start-demo-btn"
              >
                {t("dashboard.start_demo")}
              </Button>
            </div>
          ) : (
            <div className="flex items-center justify-end">
              <button
                onClick={restartTour}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-[hsl(28,90%,38%)] transition-colors"
                data-testid="restart-demo-btn"
              >
                <RotateCcw className="w-3 h-3" /> {t("dashboard.replay_tour")}
              </button>
            </div>
          )}

          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {kpis.map(kpi => (
              <StatCard key={kpi.label} {...kpi}
                onClick={kpi.label.includes(t("dashboard.total_leads").split(" ")[0]) || kpi.label.includes("Lead") || kpi.label.includes("Contacto") ? () => navigate("/leads") :
                  kpi.label.includes("Propert") || kpi.label.includes("Propiedad") ? () => navigate("/properties") :
                  kpi.label.includes("Pipeline") ? () => navigate("/pipeline") :
                  kpi.label.includes("Task") || kpi.label.includes("Tarea") ? () => navigate("/tasks") : undefined}
              />
            ))}
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            <Card className="p-6 border border-border">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold tracking-tight">{t("dashboard.lead_status")}</h3>
                <Button variant="ghost" size="sm" onClick={() => navigate("/leads")} className="text-[hsl(28,90%,38%)] text-xs hover:text-[hsl(28,90%,30%)]">
                  {t("dashboard.view_all")} <ArrowUpRight className="w-3 h-3 ml-1" />
                </Button>
              </div>
              <div style={{ width: "100%", height: 180 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={statusData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]} isAnimationActive={false}>
                      {statusData.map(entry => <Cell key={entry.name} fill={STATUS_COLORS[entry.name.toLowerCase()] ?? "#6B7280"} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-6 border border-border">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold tracking-tight">{t("dashboard.weekly_trend")}</h3>
                <span className="text-xs text-muted-foreground">{t("dashboard.new_leads_day")}</span>
              </div>
              <div style={{ width: "100%", height: 180 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={weeklyData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                    <Tooltip />
                    <Line type="monotone" dataKey="leads" stroke="#042F2E" strokeWidth={2}
                      dot={{ r: 3, fill: "#042F2E" }} isAnimationActive={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-6 border border-border">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold tracking-tight">{t("dashboard.lead_sources")}</h3>
              </div>
              {sourceData.length > 0 ? (
                <div style={{ width: "100%", height: 220 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={sourceData} cx="50%" cy="45%" outerRadius={70} dataKey="value"
                        label={({ percent }) => `${(((percent as number) || 0) * 100).toFixed(0)}%`}
                        labelLine={true} isAnimationActive={false}>
                        {sourceData.map((_, i) => <Cell key={i} fill={SOURCE_COLORS[i % SOURCE_COLORS.length]} />)}
                      </Pie>
                      <Legend iconSize={8} wrapperStyle={{ fontSize: 10 }} />
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-44 flex items-center justify-center text-muted-foreground text-sm">{t("dashboard.no_data")}</div>
              )}
            </Card>
          </div>

          {/* Bottom Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="p-6 border border-border">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold tracking-tight">{t("dashboard.recent_leads")}</h3>
                <Button size="sm" onClick={() => navigate("/leads/new")}
                  className="bg-[hsl(175,90%,10%)] hover:bg-[hsl(175,60%,18%)] dark:bg-[hsl(170,60%,45%)] dark:hover:bg-[hsl(170,60%,40%)] text-white h-8 text-xs rounded-lg" data-testid="add-lead-btn">
                  <Plus className="w-3 h-3 mr-1" /> {t("dashboard.add_lead")}
                </Button>
              </div>
              <div className="divide-y divide-border">
                {(stats?.recent_leads || []).map((lead: any) => <LeadRow key={lead.lead_id} lead={lead} t={t} />)}
                {!stats?.recent_leads?.length && (
                  <p className="text-sm text-muted-foreground py-4 text-center">{t("dashboard.no_leads")}</p>
                )}
              </div>
            </Card>

            {user.role === "manager" && teamData.length > 0 ? (
              <Card className="p-6 border border-border">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold tracking-tight">{t("dashboard.team_performance")}</h3>
                  <Button variant="ghost" size="sm" onClick={() => navigate("/settings")} className="text-[hsl(28,90%,38%)] text-xs hover:text-[hsl(28,90%,30%)]">
                    {t("dashboard.manage")} <ArrowUpRight className="w-3 h-3 ml-1" />
                  </Button>
                </div>
                <div className="space-y-3">
                  {teamData.map((u: any) => (
                    <div key={u.user_id} className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-[hsl(175,90%,10%)]/10 flex items-center justify-center text-[hsl(175,90%,10%)] font-bold text-xs flex-shrink-0">
                        {u.name?.[0]}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm truncate">{u.name}</p>
                        <p className="text-xs text-muted-foreground capitalize">{u.role}</p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-sm font-bold text-[hsl(28,90%,38%)]">{u.lead_count ?? 0}</p>
                        <p className="text-xs text-muted-foreground">{u.won_count ?? 0} {t("dashboard.won")}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            ) : (
              <Card className="p-6 border border-border">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold tracking-tight">{t("dashboard.recent_activity")}</h3>
                  <Button variant="ghost" size="sm" onClick={() => navigate("/activities")} className="text-[hsl(28,90%,38%)] text-xs hover:text-[hsl(28,90%,30%)]">
                    {t("dashboard.view_all")} <ArrowUpRight className="w-3 h-3 ml-1" />
                  </Button>
                </div>
                <div className="space-y-3">
                  {(stats?.recent_activities || []).map((act: any) => (
                    <div key={act.activity_id} className="flex gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold
                        ${act.type === "call" ? "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400" :
                          act.type === "email" ? "bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400" :
                          act.type === "meeting" ? "bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400" :
                          "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400"}`}>
                        {act.type?.[0]?.toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm line-clamp-1">{act.description}</p>
                        <p className="text-xs text-muted-foreground capitalize">{act.type}</p>
                      </div>
                    </div>
                  ))}
                  {!stats?.recent_activities?.length && (
                    <p className="text-sm text-muted-foreground py-4 text-center">{t("dashboard.no_activities")}</p>
                  )}
                </div>
              </Card>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}
