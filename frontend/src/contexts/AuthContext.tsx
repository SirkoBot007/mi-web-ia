import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { storage } from "@/src/utils/storage";
import { api } from "@/src/lib/api";

type User = { id: string; email: string; name: string; role: string };
type Ctx = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const AuthContext = createContext<Ctx>({} as Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    try {
      const token = await storage.secureGet<string>("auth_token", "");
      if (!token) { setUser(null); return; }
      const u = await api.me();
      setUser(u);
    } catch {
      setUser(null);
      await storage.secureRemove("auth_token");
    }
  };

  useEffect(() => {
    (async () => {
      await refresh();
      setLoading(false);
    })();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await api.login(email, password);
    await storage.secureSet("auth_token", res.token);
    setUser(res.user);
  };

  const logout = async () => {
    await storage.secureRemove("auth_token");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
