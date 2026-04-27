// Shared guard: waits for auth to settle before rendering protected content.
// Prevents premature /login redirects while checkAuth is running.
import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { canAccess } from "@/lib/permissions";
import type { Role } from "@/lib/permissions";

interface Props {
  children: React.ReactNode;
  /** Minimum role required. Omit to use permission matrix instead. */
  role?: "admin" | "manager";
}

export default function AuthGuard({ children, role }: Props) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  // Legacy explicit role prop (kept for backward compatibility)
  if (role === "admin" && user.role !== "admin") return <Navigate to="/dashboard" replace />;
  if (role === "manager" && !["admin", "manager"].includes(user.role)) return <Navigate to="/dashboard" replace />;

  // Permission-matrix check for all other routes
  if (!role) {
    const userRole = (user.role as Role) || "agent";
    if (!canAccess(userRole, location.pathname)) {
      return <Navigate to="/dashboard" replace />;
    }
  }

  return <>{children}</>;
}
