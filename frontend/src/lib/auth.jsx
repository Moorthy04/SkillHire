import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo } from "react";

import { api, tokens } from "./api";

const AuthContext = createContext(null);

export const HOME = {
  candidate: "/home",
  hr: "/hr",
  super_admin: "/admin",
};

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const me = useQuery({
    queryKey: ["me"],
    queryFn: () => api.get("/auth/me/"),
    enabled: !!tokens.access,
    staleTime: 60_000,
    retry: false,
  });

  const logout = useCallback(() => {
    tokens.clear();
    queryClient.clear();
    queryClient.setQueryData(["me"], null);
  }, [queryClient]);

  useEffect(() => {
    const onLogout = () => logout();
    window.addEventListener("skillhire:logout", onLogout);
    return () => window.removeEventListener("skillhire:logout", onLogout);
  }, [logout]);

  const accept = useCallback(
    (data) => {
      tokens.set(data.access, data.refresh);
      queryClient.setQueryData(["me"], data.user);
      return data.user;
    },
    [queryClient],
  );

  const value = useMemo(
    () => ({
      user: tokens.access ? (me.data ?? null) : null,
      loading: !!tokens.access && me.isPending,
      login: async (email, password) => accept(await api.post("/auth/login/", { email, password })),
      register: async (payload) => accept(await api.post("/auth/register/", payload)),
      logout,
      refresh: () => me.refetch(),
    }),
    [me, accept, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}

/** The signed-in user, for pages that are only reachable when signed in. */
export function useUser() {
  const { user } = useAuth();
  if (!user) throw new Error("useUser called without a signed-in user");
  return user;
}
