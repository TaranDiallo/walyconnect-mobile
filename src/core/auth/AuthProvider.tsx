import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

type DemoRole = "client" | "worker" | null;

type AuthContextValue = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  demoRole: DemoRole;
  setDemoRole: (role: DemoRole) => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue>({
  user: null,
  session: null,
  loading: true,
  demoRole: null,
  setDemoRole: () => {},
  signOut: async () => {}
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoRole, setDemoRole] = useState<DemoRole>(null);

  useEffect(() => {
    if (!hasSupabaseConfig || !supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user: session?.user ?? null,
    session,
    loading,
    demoRole,
    setDemoRole,
    signOut: async () => {
      setDemoRole(null);
      if (hasSupabaseConfig && supabase) {
        await supabase.auth.signOut();
      }
      setSession(null);
    }
  }), [demoRole, loading, session]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
