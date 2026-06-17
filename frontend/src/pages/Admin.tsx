// Admin panel — system stats and full user management (admin only)
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Shield, Users, Home, GitBranch, CheckSquare, Trash2, AlertTriangle } from "lucide-react";
import Layout from "@/components/Layout";
import { useAuth, api } from "@/contexts/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

export default function Admin() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user?.role !== "admin") { navigate("/dashboard"); return; }
    Promise.all([
      api.get("/api/dashboard/stats"),
      api.get("/api/users"),
    ]).then(([s, u]) => {
      setStats(s.data);
      setUsers(u.data.users);
    }).catch(() => {
      toast({ title: "Failed to load admin data", variant: "destructive" });
    }).finally(() => setLoading(false));
  }, [user]);

  const handleDeleteUser = async (userId: string, name: string) => {
    if (!window.confirm(`Delete user "${name}"? This cannot be undone.`)) return;
    try {
      await api.delete(`/api/users/${userId}`);
      setUsers(prev => prev.filter(u => u.user_id !== userId));
      toast({ title: "User deleted" });
    } catch (err: any) {
      toast({ title: "Error", description: err?.response?.data?.detail || "Failed", variant: "destructive" });
    }
  };

  const ROLE_COLORS: Record<string, string> = {
    admin: "bg-red-100 text-red-700", manager: "bg-blue-100 text-blue-700", agent: "bg-green-100 text-green-700",
  };

  return (
    <Layout title={t("nav.admin")}>
      <div className="space-y-6">
        {/* System Stats */}
        {!loading && stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Total Users", value: users.length, icon: Users, color: "text-blue-500" },
              { label: "Total Leads", value: stats.total_leads, icon: Users, color: "text-purple-500" },
              { label: "Properties", value: stats.total_properties, icon: Home, color: "text-emerald-500" },
              { label: "Pipeline Deals", value: Object.values(stats.status_breakdown || {}).reduce((a: any, b: any) => a + b, 0), icon: GitBranch, color: "text-orange-500" },
            ].map(({ label, value, icon: Icon, color }) => (
              <Card key={label} className="p-5">
                <p className="text-xs text-muted-foreground font-medium">{label}</p>
                <div className="flex items-end justify-between mt-2">
                  <span className="text-3xl font-black font-heading">{value}</span>
                  <Icon className={`w-6 h-6 ${color}`} />
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* User Management */}
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <Shield className="w-5 h-5 text-accent" />
            <h3 className="font-bold font-heading">All Users</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border">
                <tr>
                  <th className="text-left py-2 px-3 text-muted-foreground font-semibold">User</th>
                  <th className="text-left py-2 px-3 text-muted-foreground font-semibold">Email</th>
                  <th className="text-left py-2 px-3 text-muted-foreground font-semibold">Role</th>
                  <th className="text-left py-2 px-3 text-muted-foreground font-semibold hidden md:table-cell">Auth</th>
                  <th className="text-left py-2 px-3 text-muted-foreground font-semibold hidden lg:table-cell">Joined</th>
                  <th className="py-2 px-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  [...Array(5)].map((_, i) => <tr key={i}><td colSpan={6} className="py-3"><div className="h-5 bg-muted animate-pulse rounded" /></td></tr>)
                ) : users.map(u => (
                  <tr key={u.user_id} className="hover:bg-muted/30" data-testid={`admin-user-${u.user_id}`}>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-accent/10 flex items-center justify-center text-accent font-bold text-xs flex-shrink-0">
                          {u.name?.[0] || "?"}
                        </div>
                        <span className="font-semibold truncate max-w-32">{u.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-muted-foreground truncate max-w-40">{u.email}</td>
                    <td className="py-3 px-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full capitalize font-medium ${ROLE_COLORS[u.role] || ""}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-muted-foreground hidden md:table-cell capitalize">{u.auth_type}</td>
                    <td className="py-3 px-3 text-muted-foreground hidden lg:table-cell">
                      {u.created_at ? new Date(u.created_at).toLocaleDateString() : "—"}
                    </td>
                    <td className="py-3 px-3 text-right">
                      {u.user_id !== user?.user_id && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => handleDeleteUser(u.user_id, u.name)}
                          data-testid={`delete-user-${u.user_id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Danger Zone */}
        <Card className="p-6 border-red-200 dark:border-red-800">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-5 h-5 text-red-500" />
            <h3 className="font-bold font-heading text-red-500">Danger Zone</h3>
          </div>
          <p className="text-sm text-muted-foreground mb-4">These actions are irreversible. Use with caution.</p>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" className="border-red-200 text-red-600 hover:bg-red-50" size="sm" disabled>
              Export All Data
            </Button>
            <Button variant="outline" className="border-red-200 text-red-600 hover:bg-red-50" size="sm" disabled>
              Clear All Leads
            </Button>
          </div>
        </Card>
      </div>
    </Layout>
  );
}
