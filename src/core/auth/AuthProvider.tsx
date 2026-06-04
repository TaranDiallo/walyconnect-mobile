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
  onboardingComplete: boolean;
  demoRole: DemoRole;
  setDemoRole: (role: DemoRole) => void;
  markOnboardingComplete: () => void;
  completeOnboarding: (type: AccountType) => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue>({
  user: null,
  session: null,
  loading: true,
  accountType: null,
  onboardingComplete: false,
  demoRole: null,
  setDemoRole: () => {},
  markOnboardingComplete: () => {},
  completeOnboarding: () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [demoRole, setDemoRole] = useState<DemoRole>(null);
  const [accountType, setAccountType] = useState<AccountType | null>(null);
  const [onboardingComplete, setOnboardingComplete] = useState(false);

  // Profile fetch — runs whenever session changes.
  // Sets profileLoaded=true immediately when there is no session (nothing to fetch).
  useEffect(() => {
    if (!session?.user || !hasSupabaseConfig || !supabase) {
      setAccountType(null);
      setOnboardingComplete(false);
      setProfileLoaded(true);
      return;
    }
    setProfileLoaded(false);
    void (async () => {
      try {
        const { data } = await supabase
          .from("profiles")
          .select("account_type, onboarding_complete")
          .eq("user_id", session.user.id)
          .single();
        setAccountType((data?.account_type as AccountType) ?? null);
        setOnboardingComplete(data?.onboarding_complete ?? false);
      } finally {
        setProfileLoaded(true);
      }
    })();
  }, [session]);

  // Auth session listener
  useEffect(() => {
    if (!hasSupabaseConfig || !supabase) {
      setSessionLoaded(true);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setSessionLoaded(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setSessionLoaded(true);
      if (!nextSession) {
        setAccountType(null);
        setOnboardingComplete(false);
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const loading =
    !sessionLoaded || (Boolean(session) && hasSupabaseConfig && !profileLoaded);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      session,
      loading,
      accountType,
      onboardingComplete,
      demoRole,
      setDemoRole,
      markOnboardingComplete: () => setOnboardingComplete(true),
      completeOnboarding: (type: AccountType) => {
        setAccountType(type);
        setOnboardingComplete(true);
      },
      signOut: async () => {
        setDemoRole(null);
        if (hasSupabaseConfig && supabase) {
          // Clear push token before session is invalidated so the update
          // still passes RLS (user is still authenticated at this point).
          const uid = session?.user?.id;
          if (uid) {
            await supabase
              .from("profiles")
              .update({ expo_push_token: null })
              .eq("user_id", uid);
          }
          await supabase.auth.signOut();
          // onAuthStateChange clears session, accountType, onboardingComplete atomically.
        } else {
          setSession(null);
          setAccountType(null);
          setOnboardingComplete(false);
        }
      },
    }),
    [accountType, demoRole, loading, onboardingComplete, session]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
