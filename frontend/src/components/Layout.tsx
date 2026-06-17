// CRM application shell: collapsible sidebar + header + main content + mobile bottom nav
import React, { useState } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { LogOut, Menu, Sun, Moon, Building2, ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { LanguageSelector } from "@/components/LanguageSelector";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getNavItems, getBottomTabs } from "@/lib/permissions";
import type { Role } from "@/lib/permissions";

function getInitials(name: string) {
  return name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase();
}

function RoleBadge({ role, collapsed }: { role: string; collapsed: boolean }) {
  const colors: Record<string, string> = {
    admin: "bg-red-500/10 text-red-500 dark:bg-red-500/20 dark:text-red-400",
    manager: "bg-blue-500/10 text-blue-500 dark:bg-blue-500/20 dark:text-blue-400",
    agent: "bg-emerald-500/10 text-emerald-500 dark:bg-emerald-500/20 dark:text-emerald-400",
  };
  if (collapsed) return null;
  return (
    <span className={cn("text-[10px] px-2 py-0.5 rounded-full font-semibold uppercase tracking-wider", colors[role] || "bg-gray-500/10 text-gray-500")}>
      {role}
    </span>
  );
}

interface LayoutProps {
  children: React.ReactNode;
  title?: string;
}

export default function Layout({ children, title }: LayoutProps) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem("crm_sidebar_collapsed") === "true"; } catch { return false; }
  });

  const role = (user?.role as Role) || "agent";
  const navItems = getNavItems(role);
  const bottomTabs = getBottomTabs(role);

  // i18n nav label mapping
  const navLabels: Record<string, string> = {
    dashboard: t("nav.dashboard"),
    leads: t("nav.leads"),
    properties: t("nav.properties"),
    pipeline: t("nav.pipeline"),
    tasks: t("nav.tasks"),
    activities: t("nav.activities"),
    workflows: t("nav.workflows"),
    team: t("nav.team"),
    "feed-connector": t("nav.feed_connector"),
    settings: t("nav.settings"),
    admin: t("nav.admin"),
  };

  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem("crm_sidebar_collapsed", String(next)); } catch {}
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) => cn(
    "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200",
    collapsed && "justify-center px-2.5",
    isActive
      ? "bg-[hsl(175,90%,10%)] text-white dark:bg-[hsl(170,60%,45%)] dark:text-white shadow-sm"
      : "text-muted-foreground hover:text-foreground hover:bg-muted"
  );

  const sidebarContent = (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className={cn("flex items-center gap-3 px-4 py-5 border-b border-[hsl(var(--sidebar-border))] min-h-[72px]", collapsed && "justify-center px-3")}>
        <div className="w-9 h-9 bg-[hsl(175,90%,10%)] dark:bg-[hsl(170,60%,45%)] rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm">
          <Building2 className="w-5 h-5 text-white" />
        </div>
        {!collapsed && (
          <div className="flex-1 min-w-0">
            <div className="font-bold text-foreground text-lg leading-none tracking-tight">PropNex</div>
            <div className="text-[10px] text-muted-foreground mt-0.5 font-medium uppercase tracking-wider">CRM Platform</div>
          </div>
        )}
      </div>

      {/* Navigation — role-filtered */}
      <nav className="flex-1 px-2 py-4 space-y-0.5 overflow-y-auto">
        {navItems.map(({ path, label, icon: Icon, id }) => (
          <NavLink
            key={id}
            to={path}
            onClick={() => setMobileOpen(false)}
            title={collapsed ? (navLabels[id] || label) : undefined}
            className={navLinkClass}
            data-testid={`nav-${id}`}
          >
            <Icon className="w-[18px] h-[18px] flex-shrink-0" />
            {!collapsed && <span>{navLabels[id] || label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Collapse toggle (desktop) */}
      <div className="hidden lg:flex px-2 pb-2">
        <button
          onClick={toggleCollapsed}
          className="w-full flex items-center justify-center py-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          data-testid="sidebar-collapse-btn"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* User footer */}
      <div className={cn("px-2 py-3 border-t border-[hsl(var(--sidebar-border))]", collapsed && "px-2")}>
        <div className={cn("flex items-center gap-3 px-3 py-2.5 rounded-xl bg-muted/50 dark:bg-muted", collapsed && "justify-center px-2")}>
          <div className="w-8 h-8 rounded-full bg-[hsl(175,90%,10%)] dark:bg-[hsl(170,60%,45%)] flex items-center justify-center flex-shrink-0">
            {user?.picture ? (
              <img src={user.picture} alt="" className="w-full h-full rounded-full object-cover" />
            ) : (
              <span className="text-white text-xs font-bold">{getInitials(user?.name || "U")}</span>
            )}
          </div>
          {!collapsed && (
            <>
              <div className="flex-1 min-w-0">
                <div className="text-foreground text-sm font-semibold truncate">{user?.name}</div>
                <RoleBadge role={role} collapsed={collapsed} />
              </div>
              <button
                onClick={handleLogout}
                className="text-muted-foreground hover:text-destructive transition-colors"
                data-testid="logout-button"
                title={t("auth.logout")}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex flex-shrink-0 flex-col bg-[hsl(var(--sidebar-bg))] border-r border-[hsl(var(--sidebar-border))] transition-all duration-200",
          collapsed ? "w-16" : "w-64"
        )}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 flex flex-col bg-[hsl(var(--sidebar-bg))] animate-fade-in shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <header className="flex items-center gap-3 px-4 sm:px-6 h-16 border-b border-border bg-background/80 backdrop-blur-md flex-shrink-0 sticky top-0 z-30">
          {/* Hamburger — mobile only */}
          <button
            className="lg:hidden text-muted-foreground hover:text-foreground flex-shrink-0"
            onClick={() => setMobileOpen(true)}
            data-testid="mobile-menu-button"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Logo — mobile only */}
          <div className="flex items-center gap-2 lg:hidden flex-shrink-0">
            <div className="w-7 h-7 bg-[hsl(175,90%,10%)] dark:bg-[hsl(170,60%,45%)] rounded-lg flex items-center justify-center">
              <Building2 className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-sm tracking-tight">PropNex</span>
          </div>

          {/* Page title — desktop only */}
          <div className="hidden lg:block flex-1">
            {title && <h1 className="text-xl font-bold tracking-tight text-foreground">{title}</h1>}
          </div>

          {/* Title — mobile (centered) */}
          <div className="flex-1 lg:hidden text-center">
            {title && <p className="text-sm font-semibold text-foreground truncate">{title}</p>}
          </div>

          {/* Right side */}
          <div className="flex items-center gap-1 flex-shrink-0">
            <LanguageSelector />
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleTheme}
              data-testid="theme-toggle"
              className="text-muted-foreground hover:text-foreground"
            >
              {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </Button>
            {/* Avatar — mobile only */}
            <button
              className="lg:hidden w-8 h-8 rounded-full bg-[hsl(175,90%,10%)] dark:bg-[hsl(170,60%,45%)] flex items-center justify-center flex-shrink-0"
              onClick={handleLogout}
              title={`${user?.name} — Tap to logout`}
              data-testid="mobile-avatar"
            >
              {user?.picture ? (
                <img src={user.picture} alt="" className="w-full h-full rounded-full object-cover" />
              ) : (
                <span className="text-white text-xs font-bold">{getInitials(user?.name || "U")}</span>
              )}
            </button>
          </div>
        </header>

        {/* Page Content — extra bottom padding on mobile for bottom nav */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 pb-24 lg:pb-6" data-testid="main-content">
          {children}

          {/* Global Footer */}
          <footer className="mt-8 pt-4 border-t border-border text-center" data-testid="app-footer">
            <p className="text-xs text-muted-foreground">
              © {new Date().getFullYear()} Dashboard CRM. {t("footer.made_with")} <span className="text-red-500">❤</span> {t("footer.by")} Sirko007. {t("footer.rights")}
            </p>
          </footer>
        </main>

        {/* ── Mobile Bottom Navigation (hidden on lg+) ─────────────────────── */}
        <nav
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 flex items-stretch bg-background/90 backdrop-blur-md border-t border-border"
          data-testid="bottom-nav"
          style={{ height: "60px" }}
        >
          {bottomTabs.map(({ id, label, path, icon: Icon }) => {
            const isActive = location.pathname === path || location.pathname.startsWith(path + "/");
            return (
              <NavLink
                key={id}
                to={path}
                className={cn(
                  "flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors",
                  isActive ? "text-[hsl(175,90%,10%)] dark:text-[hsl(170,60%,45%)]" : "text-muted-foreground"
                )}
                data-testid={`bottom-tab-${id}`}
              >
                <Icon className={cn("w-5 h-5 transition-transform", isActive && "scale-110")} />
                <span>{navLabels[id] || label}</span>
              </NavLink>
            );
          })}

          {/* More button — opens sidebar drawer */}
          <button
            className="flex-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-muted-foreground hover:text-foreground transition-colors"
            onClick={() => setMobileOpen(true)}
            data-testid="bottom-tab-more"
          >
            <MoreHorizontal className="w-5 h-5" />
            <span>{t("nav.more")}</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
