// PropNex CRM — main app router with auth + theme + tour providers
import React, { Suspense, lazy, Component } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { TourProvider } from "@/contexts/TourContext";
import TourOverlay from "@/components/TourOverlay";
import { Toaster } from "@/components/ui/toaster";

// Error boundary so a failed lazy chunk shows an error instead of infinite spinner
class ErrorBoundary extends Component<{ children: React.ReactNode }, { hasError: boolean; msg: string }> {
  state = { hasError: false, msg: "" };
  static getDerivedStateFromError(e: Error) { return { hasError: true, msg: e.message }; }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center min-h-screen gap-4 p-8 bg-background text-foreground">
          <p className="text-destructive font-semibold">Something went wrong loading the page.</p>
          <p className="text-sm text-muted-foreground">{this.state.msg}</p>
          <button className="text-sm text-accent underline" onClick={() => window.location.reload()}>Reload</button>
        </div>
      );
    }
    return this.props.children;
  }
}

import AuthGuard from "@/components/AuthGuard";

const Login = lazy(() => import("@/pages/Login"));
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const Leads = lazy(() => import("@/pages/Leads"));
const LeadDetail = lazy(() => import("@/pages/LeadDetail"));
const Properties = lazy(() => import("@/pages/Properties"));
const PropertyDetail = lazy(() => import("@/pages/PropertyDetail"));
const Pipeline = lazy(() => import("@/pages/Pipeline"));
const Tasks = lazy(() => import("@/pages/Tasks"));
const Activities = lazy(() => import("@/pages/Activities"));
const Workflows = lazy(() => import("@/pages/Workflows"));
const Team = lazy(() => import("@/pages/Team"));
const Settings = lazy(() => import("@/pages/Settings"));
const Admin = lazy(() => import("@/pages/Admin"));
const FeedConnector = lazy(() => import("@/pages/FeedConnector"));
const PublicForm = lazy(() => import("@/pages/PublicForm"));
const Capture = lazy(() => import("@/pages/Capture"));
const AuthCallback = lazy(() => import("@/pages/AuthCallback"));
const ForgotPassword = lazy(() => import("@/pages/ForgotPassword"));
const ResetPassword = lazy(() => import("@/pages/ResetPassword"));

function Spinner() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function AppRouter() {
  const location = useLocation();
  // CRITICAL: Detect session_id in URL hash BEFORE rendering routes (prevents race conditions)
  if (location.hash?.includes("session_id=")) {
    return <AuthCallback />;
  }
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Login defaultTab="register" />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/public/lead-capture" element={<PublicForm />} />
      <Route path="/capture" element={<Capture />} />
      <Route path="/auth/callback" element={<AuthCallback />} />
      <Route path="/dashboard" element={<AuthGuard><Dashboard /></AuthGuard>} />
      <Route path="/leads" element={<AuthGuard><Leads /></AuthGuard>} />
      <Route path="/leads/:id" element={<AuthGuard><LeadDetail /></AuthGuard>} />
      <Route path="/properties" element={<AuthGuard><Properties /></AuthGuard>} />
      <Route path="/properties/:id" element={<AuthGuard><PropertyDetail /></AuthGuard>} />
      <Route path="/pipeline" element={<AuthGuard><Pipeline /></AuthGuard>} />
      <Route path="/tasks" element={<AuthGuard><Tasks /></AuthGuard>} />
      <Route path="/activities" element={<AuthGuard><Activities /></AuthGuard>} />
      <Route path="/workflows" element={<AuthGuard><Workflows /></AuthGuard>} />
      <Route path="/team" element={<AuthGuard><Team /></AuthGuard>} />
      <Route path="/feed-connector" element={<AuthGuard><FeedConnector /></AuthGuard>} />
      <Route path="/settings" element={<AuthGuard><Settings /></AuthGuard>} />
      <Route path="/admin" element={<AuthGuard><Admin /></AuthGuard>} />
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <TourProvider>
          <BrowserRouter>
            <ErrorBoundary>
              <Suspense fallback={<Spinner />}>
                <AppRouter />
              </Suspense>
              <TourOverlay />
            </ErrorBoundary>
            <Toaster />
          </BrowserRouter>
        </TourProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
