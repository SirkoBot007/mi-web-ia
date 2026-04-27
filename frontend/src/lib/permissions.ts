// Single source of truth for CRM permissions — Phase 10
import {
  LayoutDashboard, Users, Home, GitBranch, CheckSquare,
  Zap, Building2, Plug, Settings, Shield, MessageSquare,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type Role = "admin" | "manager" | "agent";

export interface NavItem {
  id: string;
  label: string;
  path: string;
  icon: LucideIcon;
  roles: Role[];
}

// ── Master nav list — order determines sidebar order ───────────────────────────
export const NAV_ITEMS: NavItem[] = [
  { id: "dashboard",      label: "Dashboard",      path: "/dashboard",      icon: LayoutDashboard, roles: ["admin", "manager", "agent"] },
  { id: "leads",          label: "Leads",          path: "/leads",          icon: Users,           roles: ["admin", "manager", "agent"] },
  { id: "properties",     label: "Properties",     path: "/properties",     icon: Home,            roles: ["admin", "manager", "agent"] },
  { id: "pipeline",       label: "Pipeline",       path: "/pipeline",       icon: GitBranch,       roles: ["admin", "manager", "agent"] },
  { id: "tasks",          label: "Tasks",          path: "/tasks",          icon: CheckSquare,     roles: ["admin", "manager", "agent"] },
  { id: "activities",     label: "Activities",     path: "/activities",     icon: MessageSquare,   roles: ["admin", "manager", "agent"] },
  { id: "workflows",      label: "Workflows",      path: "/workflows",      icon: Zap,             roles: ["admin", "manager"] },
  { id: "team",           label: "Team",           path: "/team",           icon: Building2,       roles: ["admin", "manager"] },
  { id: "feed-connector", label: "Feed Connector", path: "/feed-connector", icon: Plug,            roles: ["admin"] },
  { id: "settings",       label: "Settings",       path: "/settings",       icon: Settings,        roles: ["admin"] },
  { id: "admin",          label: "Admin",          path: "/admin",          icon: Shield,          roles: ["admin"] },
];

// ── Bottom tab IDs per role (4 primary + More opens sidebar) ──────────────────
export const BOTTOM_TABS: Record<Role, string[]> = {
  admin:   ["dashboard", "leads", "pipeline", "properties"],
  manager: ["dashboard", "leads", "pipeline", "team"],
  agent:   ["dashboard", "leads", "pipeline", "tasks"],
};

// ── Helpers ───────────────────────────────────────────────────────────────────
export function getNavItems(role: Role): NavItem[] {
  return NAV_ITEMS.filter(item => item.roles.includes(role));
}

export function getBottomTabs(role: Role): NavItem[] {
  const ids = BOTTOM_TABS[role] || BOTTOM_TABS.agent;
  return ids.map(id => NAV_ITEMS.find(n => n.id === id)!).filter(Boolean);
}

/** Returns true if the given role can access the path. */
export function canAccess(role: Role, path: string): boolean {
  // Normalize: strip trailing slash, query string and hash
  const base = path.split("?")[0].split("#")[0].replace(/\/$/, "");
  // Match exact path or parent (e.g. /leads matches /leads/123)
  const item = NAV_ITEMS.find(n => n.path === base || base.startsWith(n.path + "/"));
  if (!item) return true; // Unknown/sub route → allow
  return item.roles.includes(role);
}
