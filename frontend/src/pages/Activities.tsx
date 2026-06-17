// Communication log / Activities page
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { MessageSquare, Filter } from "lucide-react";
import Layout from "@/components/Layout";
import { useAuth, api } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const TYPE_ICONS: Record<string, string> = {
  call: "📞", email: "📧", meeting: "🤝", note: "📝", sms: "💬",
};
const TYPE_COLORS: Record<string, string> = {
  call: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  email: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  meeting: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  note: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400",
  sms: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
};

export default function Activities() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [activities, setActivities] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState("all");
  const [leadFilter, setLeadFilter] = useState("all");

  useEffect(() => {
    fetchData();
  }, [user, typeFilter, leadFilter]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params: any = { limit: 100 };
      if (typeFilter !== "all") params.type = typeFilter;
      if (leadFilter !== "all") params.lead_id = leadFilter;
      const [actRes, leadsRes] = await Promise.all([
        api.get("/api/activities", { params }),
        api.get("/api/leads", { params: { limit: 100 } }),
      ]);
      setActivities(actRes.data.items);
      setLeads(leadsRes.data.items);
    } catch {} finally { setLoading(false); }
  };

  const getLeadName = (lead_id: string) => leads.find(l => l.lead_id === lead_id)?.name || "Unknown";

  // Group by date
  const grouped: Record<string, any[]> = {};
  activities.forEach(act => {
    const date = new Date(act.created_at).toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
    if (!grouped[date]) grouped[date] = [];
    grouped[date].push(act);
  });

  return (
    <Layout title={t("activities.title")}>
      <div className="space-y-4">
        {/* Filters */}
        <div className="flex gap-3 flex-wrap">
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-40" data-testid="activity-type-filter"><SelectValue placeholder="All Types" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("activities.all_types")}</SelectItem>
              {["call", "email", "meeting", "note", "sms"].map(t => (
                <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={leadFilter} onValueChange={setLeadFilter}>
            <SelectTrigger className="w-52" data-testid="activity-lead-filter"><SelectValue placeholder="All Leads" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Leads</SelectItem>
              {leads.map((l: any) => <SelectItem key={l.lead_id} value={l.lead_id}>{l.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {loading ? (
          <div className="space-y-2">{[...Array(8)].map((_, i) => <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />)}</div>
        ) : activities.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground">
            <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>{t("activities.no_activities")}</p>
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(grouped).map(([date, acts]) => (
              <div key={date}>
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">{date}</h3>
                <div className="space-y-2">
                  {acts.map(act => (
                    <Card key={act.activity_id} className="flex items-start gap-4 p-4 animate-fade-in" data-testid={`activity-${act.activity_id}`}>
                      <div className="text-2xl flex-shrink-0">{TYPE_ICONS[act.type] || "📋"}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span
                            className="text-sm font-semibold text-accent cursor-pointer hover:underline"
                            onClick={() => navigate(`/leads/${act.lead_id}`)}
                          >
                            {getLeadName(act.lead_id)}
                          </span>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${TYPE_COLORS[act.type] || ""}`}>
                            {act.type}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground line-clamp-2">{act.description}</p>
                      </div>
                      <span className="text-xs text-muted-foreground flex-shrink-0">
                        {new Date(act.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </Card>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
