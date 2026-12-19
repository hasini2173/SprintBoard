import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api";
import { AuthContext } from "./contextValue";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const response = await api.get("/auth/me");
      setUser(response.data?.data?.user || null);
      return response.data?.data?.user || null;
    } catch (error) {
      if (error.response?.status === 401) {
        setUser(null);
        return null;
      }
      throw error;
    }
  }, []);

  useEffect(() => {
    const interceptorId = api.interceptors.response.use(
      (response) => response,
      (error) => {
        const requestUrl = error.config?.url || "";
        if (
          error.response?.status === 401 &&
          !requestUrl.endsWith("/auth/login") &&
          !requestUrl.endsWith("/auth/register")
        ) {
          setUser(null);
        }
        return Promise.reject(error);
      }
    );

    let active = true;
    api.get("/auth/me")
      .then((response) => {
        if (active) setUser(response.data?.data?.user || null);
      })
      .catch((error) => {
        if (active && error.response?.status !== 401) {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      api.interceptors.response.eject(interceptorId);
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const response = await api.post("/auth/login", credentials);
    const signedInUser = response.data?.data?.user;
    setUser(signedInUser || null);
    return signedInUser;
  }, []);

  const register = useCallback(async (details) => {
    const response = await api.post("/auth/register", details);
    const newUser = response.data?.data?.user;
    setUser(newUser || null);
    return newUser;
  }, []);

  const updateProfile = useCallback(async (details) => {
    const response = await api.put("/auth/me", details);
    const updatedUser = response.data?.data?.user;
    setUser(updatedUser || null);
    return updatedUser;
  }, []);

  const logout = useCallback(async () => {
    await api.post("/auth/logout");
    setUser(null);
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    login,
    register,
    logout,
    updateProfile,
    refreshUser,
  }), [user, loading, login, register, logout, updateProfile, refreshUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
