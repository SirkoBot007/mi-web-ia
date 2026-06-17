// Team management page — admin & manager roles
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { UserPlus, Users, Trophy, Target, Phone, Mail, Shield } from "lucide-react";
import Layout from "@/components/Layout";
import { useAuth, api } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const ROLE_STYLES: Record<string, string> = {
  admin: "bg-red-500/15 text-red-500 border-red-500/30",
  manager: "bg-blue-500/15 text-blue-500 border-blue-500/30",
  agent: "bg-green-500/15 text-green-500 border-green-500/30",
};

function getInitials(name: string) {
  return name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();
}

function StatPill({ label, value, icon: Icon, color }: { label: string; value: number; icon: any; color: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className={cn("w-7 h-7 rounded-md flex items-center justify-center flex-shrink-0", color)}>
        <Icon className="w-3.5 h-3.5" />
      </div>
      <div>
        <div className="text-xs text-muted-foreground leading-none">{label}</div>
        <div className="text-sm font-semibold mt-0.5">{value}</div>
      </div>
    </div>
  );
}

export default function Team() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t } = useTranslation();
  const [team, setTeam] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [filter, setFilter] = useState("all");
  const [newUser, setNewUser] = useState({ name: "", email: "", password: "", role: "agent", phone: "" });
  const [saving, setSaving] = useState(false);

  const fetchTeam = async () => {
    setLoading(true);
    try {
      const res = await api.get("/api/users/team-stats");
      setTeam(res.data.team);
    } catch {
      toast({ title: "Failed to load team", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchTeam(); }, []);

  const handleAdd = async () => {
    if (!newUser.name || !newUser.email || !newUser.password) {
      toast({ title: "Name, email and password are required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await api.post("/api/users", newUser);
      toast({ title: "Team member added" });
      setShowAdd(false);
      setNewUser({ name: "", email: "", password: "", role: "agent", phone: "" });
      fetchTeam();
    } catch (err: any) {
      toast({ title: err?.response?.data?.detail || "Failed to add user", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const filtered = filter === "all" ? team : team.filter(m => m.role === filter);

  const stats = {
    total: team.length,
    agents: team.filter(m => m.role === "agent").length,
    managers: team.filter(m => m.role === "manager").length,
    totalLeads: team.reduce((s, m) => s + (m.lead_count || 0), 0),
  };

  return (
    <Layout title={t("team.title")}>
      <div className="space-y-6">
        {/* Summary cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Total Members", value: stats.total, icon: Users, color: "bg-blue-500/15 text-blue-500" },
            { label: "Agents", value: stats.agents, icon: Shield, color: "bg-green-500/15 text-green-500" },
            { label: "Managers", value: stats.managers, icon: Shield, color: "bg-purple-500/15 text-purple-500" },
            { label: "Total Leads", value: stats.totalLeads, icon: Target, color: "bg-orange-500/15 text-orange-500" },
          ].map(({ label, value, icon: Icon, color }) => (
            <Card key={label} className="p-4">
              <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center mb-2", color)}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="text-2xl font-bold">{value}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{label}</div>
            </Card>
          ))}
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-3">
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-36" data-testid="team-role-filter">
              <SelectValue placeholder="All roles" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All roles</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
              <SelectItem value="manager">Manager</SelectItem>
              <SelectItem value="agent">Agent</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex-1" />
          {user?.role === "admin" && (
            <Button onClick={() => setShowAdd(true)} data-testid="add-team-member-btn">
              <UserPlus className="w-4 h-4 mr-2" />
              Add Member
            </Button>
          )}
        </div>

        {/* Team grid */}
        {loading ? (
          <div className="flex items-center justify-center h-40">
            <div className="w-7 h-7 border-4 border-accent border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-muted-foreground" data-testid="team-empty">
            <Users className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>No team members found</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="team-grid">
            {filtered.map(member => (
              <Card key={member.user_id} className="p-5 hover:shadow-md transition-shadow" data-testid="team-member-card">
                <div className="flex items-start gap-3 mb-4">
                  <div className="w-11 h-11 rounded-full bg-accent flex items-center justify-center flex-shrink-0">
                    {member.picture ? (
                      <img src={member.picture} alt="" className="w-full h-full rounded-full object-cover" />
                    ) : (
                      <span className="text-white text-sm font-bold">{getInitials(member.name)}</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm truncate">{member.name}</div>
                    <span className={cn("text-xs px-2 py-0.5 rounded-full border font-medium capitalize mt-1 inline-block", ROLE_STYLES[member.role] || ROLE_STYLES.agent)}>
                      {member.role}
                    </span>
                  </div>
                </div>

                <div className="space-y-1 text-xs text-muted-foreground mb-4">
                  {member.email && (
                    <div className="flex items-center gap-1.5 truncate">
                      <Mail className="w-3 h-3 flex-shrink-0" />
                      <span className="truncate">{member.email}</span>
                    </div>
                  )}
                  {member.phone && (
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-3 h-3 flex-shrink-0" />
                      <span>{member.phone}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-border">
                  <StatPill label="Leads" value={member.lead_count || 0} icon={Target} color="bg-blue-500/15 text-blue-500" />
                  <StatPill label="Won" value={member.won_count || 0} icon={Trophy} color="bg-green-500/15 text-green-500" />
                  <div className="text-xs text-muted-foreground">
                    {member.lead_count > 0
                      ? `${Math.round((member.won_count / member.lead_count) * 100)}% win`
                      : "—"}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Add Member Dialog */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="w-[calc(100%-2rem)] sm:max-w-md" data-testid="add-member-dialog">
          <DialogHeader>
            <DialogTitle>Add Team Member</DialogTitle>
            <DialogDescription>Create a new user account for your team.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 mt-2">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Full Name *</label>
              <Input
                placeholder="Jane Smith"
                value={newUser.name}
                onChange={e => setNewUser(p => ({ ...p, name: e.target.value }))}
                data-testid="member-name-input"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Email *</label>
              <Input
                type="email"
                placeholder="jane@example.com"
                value={newUser.email}
                onChange={e => setNewUser(p => ({ ...p, email: e.target.value }))}
                data-testid="member-email-input"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Password *</label>
              <Input
                type="password"
                placeholder="Minimum 6 characters"
                value={newUser.password}
                onChange={e => setNewUser(p => ({ ...p, password: e.target.value }))}
                data-testid="member-password-input"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Role</label>
              <Select value={newUser.role} onValueChange={v => setNewUser(p => ({ ...p, role: v }))}>
                <SelectTrigger data-testid="member-role-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="agent">Agent</SelectItem>
                  <SelectItem value="manager">Manager</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Phone (optional)</label>
              <Input
                placeholder="+1234567890"
                value={newUser.phone}
                onChange={e => setNewUser(p => ({ ...p, phone: e.target.value }))}
                data-testid="member-phone-input"
              />
            </div>
            <div className="flex gap-2 pt-1">
              <Button variant="outline" className="flex-1" onClick={() => setShowAdd(false)}>Cancel</Button>
              <Button className="flex-1" onClick={handleAdd} disabled={saving} data-testid="save-member-btn">
                {saving ? "Adding…" : "Add Member"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
