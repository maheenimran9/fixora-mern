import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService, refreshSession, clearAccessToken } from '../services/authService';
import { disconnectRealtimeSocket } from '../services/socketClient';

const AuthContext = createContext(null);

export function getDashboardPathForUser(user) {
  if (!user) return '/login';
  switch (user.role) {
    case 'Admin':
      return '/admin/dashboard';
    case 'Provider':
      if (user.approvalStatus === 'Approved') return '/provider/dashboard';
      if (user.approvalStatus === 'Rejected') return '/provider/status';
      return '/provider/pending';
    case 'Customer':
    default:
      return '/customer/dashboard';
  }
}

export function getDashboardPathForRole(role, approvalStatus) {
  return getDashboardPathForUser({ role, approvalStatus });
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const reloadUser = useCallback(async () => {
    const data = await authService.getMe();
    setUser(data.user);
    return data.user;
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const restoredUser = await refreshSession();
      if (active) {
        setUser(restoredUser);
        setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const data = await authService.login(credentials);
    setUser(data.user);
    return data.user;
  }, []);

  const bootstrapAdmin = useCallback(async (payload) => {
    const data = await authService.bootstrapAdmin(payload);
    if (data?.user && data?.accessToken) {
      setUser(data.user);
    }
    return data;
  }, []);

  const registerAdminWithInvite = useCallback(async (payload) => {
    const data = await authService.registerAdminWithInvite(payload);
    if (data?.user && data?.accessToken) {
      setUser(data.user);
    }
    return data;
  }, []);

  const registerCustomer = useCallback(async (payload) => {
    const data = await authService.registerCustomer(payload);
    if (data?.user && data?.accessToken) {
      setUser(data.user);
    }
    return data;
  }, []);

  const registerProvider = useCallback(async (payload) => {
    const data = await authService.registerProvider(payload);
    if (data?.user && data?.accessToken) {
      setUser(data.user);
    }
    return data;
  }, []);

  const verifyEmail = useCallback(async (payload) => {
    const data = await authService.verifyEmail(payload);
    if (data?.user) {
      setUser(data.user);
    }
    return data;
  }, []);

  const resendVerification = useCallback(async (payload) => {
    return authService.resendVerification(payload);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      disconnectRealtimeSocket();
      clearAccessToken();
      setUser(null);
    }
  }, []);

  const value = {
    user,
    setUser,
    isAuthenticated: Boolean(user),
    isLoading,
    login,
    bootstrapAdmin,
    registerAdminWithInvite,
    registerCustomer,
    registerProvider,
    verifyEmail,
    resendVerification,
    logout,
    reloadUser
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
