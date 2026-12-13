"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/app/lib/api";
import { setResourceIdentity } from "@/app/lib/resourceCache";
import type { User } from "@/app/lib/domain";

type SessionContextValue = {
  user: User | null;
  loading: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const result = await api<{ user: User }>("/auth/me");
      if (requestId.current === id) {
        setResourceIdentity(`${result.user.id}:${result.user.role}`);
        setUser(result.user);
      }
    } catch (error) {
      if (requestId.current === id) { setResourceIdentity(null); setUser(null); }
      throw error;
    } finally {
      if (requestId.current === id) setLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    requestId.current += 1;
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      setResourceIdentity(null);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const id = ++requestId.current;
    api<{ user: User }>("/auth/me")
      .then((result) => { if (active && requestId.current === id) { setResourceIdentity(`${result.user.id}:${result.user.role}`); setUser(result.user); } })
      .catch(() => { if (active && requestId.current === id) { setResourceIdentity(null); setUser(null); } })
      .finally(() => { if (active && requestId.current === id) setLoading(false); });
    return () => { active = false; };
  }, []);

  const value = useMemo(() => ({ user, loading, refresh, signOut }), [user, loading, refresh, signOut]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
