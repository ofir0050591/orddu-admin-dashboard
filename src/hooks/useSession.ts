import { useState, useEffect } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

export type SessionState = {
  user: User | null;
  session: Session | null;
  aal: "aal1" | "aal2" | null;
  isAdmin: boolean;
  loading: boolean;
};

export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>({
    user: null,
    session: null,
    aal: null,
    isAdmin: false,
    loading: true,
  });

  useEffect(() => {
    let mounted = true;

    async function load(session: Session | null) {
      if (!session) {
        if (mounted) setState({ user: null, session: null, aal: null, isAdmin: false, loading: false });
        return;
      }

      const [aalResult, rolesResult] = await Promise.all([
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
        supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", session.user.id)
          .eq("role", "admin")
          .maybeSingle(),
      ]);

      const aal = (aalResult.data?.currentLevel ?? "aal1") as "aal1" | "aal2";
      const isAdmin = !!rolesResult.data;

      if (mounted) {
        setState({ user: session.user, session, aal, isAdmin, loading: false });
      }
    }

    supabase.auth.getSession().then(({ data }) => load(data.session));

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      load(session);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return state;
}
