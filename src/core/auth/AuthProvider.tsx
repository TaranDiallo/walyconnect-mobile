import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import type { AccountType } from "@/shared/types/database";
import { hasSupabaseConfig, supabase } from "@/core/supabase/client";

type DemoRole = "client" | "worker" | null;

type AuthContextValue = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  accountType: AccountType | null;
  demoRole: DemoRole;
  emailConfirmed: boolean;
  setDemoRole: (role: DemoRole) => void;
  signOut: () => Promise<void>;
  resendConfirmationEmail: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue>({
  user: null,
  session: null,
  loading: true,
  accountType: null,
  demoRole: null,
  emailConfirmed: false,
  setDemoRole: () => {},
  signOut: async () => {},
  resendConfirmationEmail: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoRole, setDemoRole] = useState<DemoRole>(null);
  const [accountType, setAccountType] = useState<AccountType | null>(null);

  useEffect(() => {
    if (!session?.user || !hasSupabaseConfig || !supabase) {
      setAccountType(null);
      return;
    }
    supabase
      .from("profiles")
      .select("account_type")
      .eq("user_id", session.user.id)
      .single()
      .then(({ data }) => {
        setAccountType((data?.account_type as AccountType) ?? null);
      });
  }, [session]);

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

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      session,
      loading,
      accountType,
      demoRole,
      emailConfirmed: Boolean(session?.user.email_confirmed_at),
      setDemoRole,
      signOut: async () => {
        setDemoRole(null);
        setAccountType(null);
        if (hasSupabaseConfig && supabase) await supabase.auth.signOut();
        setSession(null);
      },
      resendConfirmationEmail: async () => {
        if (!hasSupabaseConfig || !supabase || !session?.user.email) return;
        const { error } = await supabase.auth.resend({ type: "signup", email: session.user.email });
        if (error) console.warn("[AuthProvider] resendConfirmationEmail failed:", error.message);
      },
    }),
    [accountType, demoRole, loading, session]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
