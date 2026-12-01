"use client";
import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ADMIN_EMAIL, supabase } from "../lib/supabase";

type TesterProfile = { status: "approved" | "pending"; display_name: string | null };
type UserRole = "admin" | "tester" | "external";
type AuthState = {
  session: Session | null;
  profile: TesterProfile | null;
  loading: boolean;
  isAdmin: boolean;
  isTester: boolean;
  playStoreApproved: boolean;
  role: UserRole;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthState>({
  session: null,
  profile: null,
  loading: true,
  isAdmin: false,
  isTester: false,
  playStoreApproved: false,
  role: "external",
  refreshProfile: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<TesterProfile | null>(null);
  const [isTester, setIsTester] = useState(false);
  const [playStoreApproved, setPlayStoreApproved] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (current: Session | null) => {
    if (!current) {
      setProfile(null);
      setIsTester(false);
      setPlayStoreApproved(false);
      return;
    }
    const email = current.user.email?.toLowerCase() || "";
    if (email === ADMIN_EMAIL) {
      setProfile({ status: "approved", display_name: current.user.user_metadata?.full_name || null });
      setIsTester(false);
      setPlayStoreApproved(true);
      return;
    }
    const { data: claimed } = await supabase.rpc("claim_tester_access");
    const [{ data: siteTester }, { data: testerProf }] = await Promise.all([
      claimed
        ? supabase
            .from("site_testers")
            .select("display_name,status,added_by")
            .eq("email", email)
            .eq("status", "active")
            .maybeSingle()
        : Promise.resolve({ data: null }),
      supabase
        .from("tester_profiles")
        .select("display_name,status")
        .eq("id", current.user.id)
        .maybeSingle(),
    ]);

    const activeSiteTester = Boolean(siteTester);
    const approvedPlay =
      testerProf?.status === "approved" ||
      (activeSiteTester && siteTester?.added_by === ADMIN_EMAIL);

    setIsTester(activeSiteTester);
    setPlayStoreApproved(approvedPlay);

    if (approvedPlay) {
      setProfile({
        status: "approved",
        display_name: siteTester?.display_name || testerProf?.display_name || null,
      });
    } else if (activeSiteTester || testerProf) {
      setProfile({
        status: "pending",
        display_name: siteTester?.display_name || testerProf?.display_name || null,
      });
    } else {
      setProfile(null);
    }
  }, []);

  const refreshProfile = useCallback(() => loadProfile(session), [loadProfile, session]);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      await loadProfile(data.session);
      setLoading(false);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setLoading(true);
      void loadProfile(next).finally(() => setLoading(false));
    });
    return () => subscription.unsubscribe();
  }, [loadProfile]);

  const isAdmin = session?.user.email?.toLowerCase() === ADMIN_EMAIL;
  const role: UserRole = isAdmin ? "admin" : isTester ? "tester" : "external";
  const value = useMemo(
    () => ({ session, profile, loading, isAdmin, isTester, playStoreApproved, role, refreshProfile }),
    [session, profile, loading, isAdmin, isTester, playStoreApproved, role, refreshProfile]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
