import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { api, setCsrf } from "./api";

export interface User { id: string; full_name: string; email: string; phone: string; role: "USER" | "ADMIN"; }
interface Ctx { user: User | null; loading: boolean; login: (email: string, password: string, mfa?: string) => Promise<User>; adminLogin: (email: string, password: string, code: string) => Promise<User>; logout: () => Promise<void>; refresh: () => Promise<void>; }
const AuthCtx = createContext<Ctx>(null as any);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const refresh = async () => {
    try { const r = await api("/auth/me"); setCsrf(r.csrf_token); setUser(r.user); }
    catch { setUser(null); }
    finally { setLoading(false); }
  };
  useEffect(() => { refresh(); }, []);
  const login = async (email: string, password: string, mfa_code?: string) => {
    const r = await api("/auth/login", { body: { email, password, mfa_code: mfa_code || null } });
    setCsrf(r.csrf_token); setUser(r.user); return r.user as User;
  };
  const adminLogin = async (email: string, password: string, mfa_code: string) => {
    const r = await api("/auth/admin/login", { body: { email, password, mfa_code } });
    setCsrf(r.csrf_token); setUser(r.user); return r.user as User;
  };
  const logout = async () => {
    try { await api("/auth/logout", { method: "POST", body: {} }); }
    finally {
      setUser(null); setCsrf("");
      // Saved application drafts hold personal details; never leave them behind on a shared device.
      try { Object.keys(localStorage).filter((k) => k.startsWith("lp-draft-")).forEach((k) => localStorage.removeItem(k)); } catch { /* storage unavailable */ }
    }
  };
  return <AuthCtx.Provider value={{ user, loading, login, adminLogin, logout, refresh }}>{children}</AuthCtx.Provider>;
}
