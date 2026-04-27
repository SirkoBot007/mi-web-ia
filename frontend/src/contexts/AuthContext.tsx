// JWT auth context with Google OAuth support.
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import axios from "axios";

export const api = axios.create({ baseURL: "" });

export interface User {
  user_id: string;
  email: string;
  name: string;
  picture?: string;
  auth_type: string;
  role: "admin" | "manager" | "agent" | string;
  roles?: string[];
  phone?: string;
  is_active?: boolean;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  googleAuth: () => void;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
  setToken: (token: string | null) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const tokenRef = useRef<string | null>(null);

  useEffect(() => {
    const interceptor = api.interceptors.request.use((config) => {
      if (tokenRef.current) {
        config.headers.Authorization = `Bearer ${tokenRef.current}`;
      }
      return config;
    });
    return () => api.interceptors.request.eject(interceptor);
  }, []);

  const setToken = useCallback((token: string | null) => {
    tokenRef.current = token;
    if (token) {
      localStorage.setItem("crm_access_token", token);
      api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
    } else {
      localStorage.removeItem("crm_access_token");
      delete api.defaults.headers.common["Authorization"];
    }
  }, []);

  const checkAuth = useCallback(async () => {
    // CRITICAL: Skip /me check if returning from OAuth — let AuthCallback handle it
    if (window.location.hash?.includes("session_id=")) {
      setLoading(false);
      return;
    }
    if (!tokenRef.current) {
      const stored = localStorage.getItem("crm_access_token");
      if (stored) {
        tokenRef.current = stored;
        api.defaults.headers.common["Authorization"] = `Bearer ${stored}`;
      } else {
        setUser(null);
        setLoading(false);
        return;
      }
    }
    try {
      const res = await api.get<User>("/api/auth/me");
      setUser(res.data);
    } catch {
      setUser(null);
      setToken(null);
    } finally {
      setLoading(false);
    }
  }, [setToken]);

  useEffect(() => { checkAuth(); }, [checkAuth]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.post("/api/auth/login", { email, password });
    setToken(res.data.access_token);
    setUser(res.data.user);
  }, [setToken]);

  const signup = useCallback(async (name: string, email: string, password: string) => {
    const res = await api.post("/api/auth/signup", { name, email, password });
    setToken(res.data.access_token);
    setUser(res.data.user);
  }, [setToken]);

  // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
  const googleAuth = useCallback(() => {
    const redirectUrl = window.location.origin + "/dashboard";
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
  }, []);

  const logout = useCallback(async () => {
    try { await api.post("/api/auth/logout"); } finally {
      setToken(null);
      setUser(null);
    }
  }, [setToken]);

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, googleAuth, logout, checkAuth, setToken }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
