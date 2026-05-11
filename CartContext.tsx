import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type AuthCtx = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AuthCtx | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  const clearAuthState = () => {
    setSession(null);
    setUser(null);
    setIsAdmin(false);
  };

  const checkAdmin = async (activeSession?: Session | null): Promise<void> => {
    try {
      const sess = activeSession ?? (await supabase.auth.getSession()).data.session;
      const accessToken = sess?.access_token;

      if (!sess?.user || !accessToken) {
        setIsAdmin(false);
        return;
      }

      const { data: verifiedUser, error: userError } = await supabase.auth.getUser(accessToken);
      if (userError || !verifiedUser.user) {
        await supabase.auth.signOut();
        clearAuthState();
        return;
      }

      const { data, error } = await supabase.functions.invoke<{ isAdmin: boolean }>("admin-status", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (error) {
        console.error("checkAdmin error", error);
        setIsAdmin(false);
        return;
      }
      setIsAdmin(Boolean(data?.isAdmin));
    } catch (e) {
      console.error("checkAdmin exception", e);
      setIsAdmin(false);
    }
  };

  useEffect(() => {
    // 1. Subscribe FIRST (no async work inside callback)
    const { data: sub } = supabase.auth.onAuthStateChange((event, sess) => {
      if (event === "INITIAL_SESSION") return;

      setSession(sess);
      setUser(sess?.user ?? null);
      if (sess?.user) {
        setTimeout(() => checkAdmin(sess), 0);
      } else {
        setIsAdmin(false);
      }
    });

    // 2. THEN fetch existing session — verify it's still valid on server
    supabase.auth.getSession().then(async ({ data: { session: sess } }) => {
      if (sess?.user) {
        // Validate session against server; if invalid, sign out cleanly
        const { error } = await supabase.auth.getUser();
        if (error) {
          console.warn("Stale session detected, signing out:", error.message);
          await supabase.auth.signOut();
          clearAuthState();
          setLoading(false);
          return;
        }
        setSession(sess);
        setUser(sess.user);
        await checkAdmin(sess);
      } else {
        clearAuthState();
      }
      setLoading(false);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    clearAuthState();
  };

  return (
    <Ctx.Provider value={{ user, session, loading, isAdmin, signOut }}>
      {children}
    </Ctx.Provider>
  );
};

export const useAuth = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used within AuthProvider");
  return c;
};
