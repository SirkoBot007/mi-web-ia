// OAuth callback — exchanges session_id from URL hash for JWT
import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import { useAuth, api } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";

export default function AuthCallback() {
  const navigate = useNavigate();
  const { setToken, checkAuth } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const hasProcessed = useRef(false);

  useEffect(() => {
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const processAuth = async () => {
      try {
        // Get session_id from URL fragment (#session_id=...)
        const hash = window.location.hash;
        const match = hash.match(/session_id=([^&]+)/);
        const sessionId = match?.[1];

        // Also check search params as fallback
        const params = new URLSearchParams(window.location.search);
        const sessionIdParam = params.get("session_id");
        const tokenParam = params.get("token");

        if (tokenParam) {
          setToken(tokenParam);
          await checkAuth();
          navigate("/dashboard", { replace: true });
          return;
        }

        const sid = sessionId || sessionIdParam;
        if (sid) {
          const res = await api.post("/api/auth/google/callback", { session_id: sid });
          setToken(res.data.access_token);
          navigate("/dashboard", { replace: true, state: { user: res.data.user } });
          return;
        }
        setError("Authentication failed. No session ID found.");
      } catch {
        setError("Authentication failed. Please try again.");
      }
    };
    processAuth();
  }, [navigate, setToken, checkAuth]);

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-8">
        <AlertCircle className="w-12 h-12 text-destructive" />
        <p className="text-foreground font-medium" data-testid="auth-error">{error}</p>
        <Button onClick={() => navigate("/login")} data-testid="auth-back-to-login">
          Back to Login
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-muted-foreground">Signing you in...</p>
      </div>
    </div>
  );
}
