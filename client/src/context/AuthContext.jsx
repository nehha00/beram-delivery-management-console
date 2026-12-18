import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { authApi } from "../services/api";

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("beram_user") || "null");
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [token, setToken] = useState(() => localStorage.getItem("beram_token"));
  const [initializing, setInitializing] = useState(true);

  const logout = useCallback(() => {
    localStorage.removeItem("beram_token");
    localStorage.removeItem("beram_user");
    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const activeToken = localStorage.getItem("beram_token");
    if (!activeToken) {
      setInitializing(false);
      return null;
    }
    try {
      const res = await authApi.me();
      const freshUser = res.data.data;
      setUser(freshUser);
      localStorage.setItem("beram_user", JSON.stringify(freshUser));
      return freshUser;
    } catch (error) {
      if (error.response?.status === 401) {
        logout();
      }
      return null;
    } finally {
      setInitializing(false);
    }
  }, [logout]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const onUnauthorized = () => logout();
    window.addEventListener("beram:unauthorized", onUnauthorized);
    return () => window.removeEventListener("beram:unauthorized", onUnauthorized);
  }, [logout]);

  const login = useCallback(async (email, password) => {
    const res = await authApi.login(email, password);
    const { token: nextToken, user: nextUser } = res.data;
    localStorage.setItem("beram_token", nextToken);
    localStorage.setItem("beram_user", JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
    return nextUser;
  }, []);

  const updateUser = useCallback((patch) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      localStorage.setItem("beram_user", JSON.stringify(next));
      return next;
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        initializing,
        isAuthenticated: Boolean(token && user),
        isAdmin: user?.role === "admin",
        isRider: user?.role === "rider",
        login,
        logout,
        refreshUser,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
