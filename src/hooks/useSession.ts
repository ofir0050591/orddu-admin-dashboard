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

    // M-13: onAuthStateChange only fires ~hourly, so isAdmin could stay stale
    // after a role revoke. Re-query the admin role every 5 min and demote in
    // place. (Backend requireRole already enforces every request — this just
    // stops a de-adminned user seeing stale admin UI until reload.)
    const roleInterval = setInterval(async () => {
      const { data } = await supabase.auth.getSession();
      const session = data.session;
      if (!session) return;
      const { data: roleRow } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", session.user.id)
        .eq("role", "admin")
        .maybeSingle();
      if (mounted) {
        setState((prev) => (prev.isAdmin === !!roleRow ? prev : { ...prev, isAdmin: !!roleRow }));
      }
    }, 5 * 60 * 1000);

    return () => {
      mounted = false;
      clearInterval(roleInterval);
      sub.subscription.unsubscribe();
    };
  }, []);

  return state;
}
