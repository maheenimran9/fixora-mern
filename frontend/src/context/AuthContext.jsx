import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService, refreshSession, clearAccessToken } from '../services/authService';
import { connectSocket, disconnectSocket } from '../socket/socketClient';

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

  const syncSocketSession = useCallback(
    (authenticatedUser) => {
      if (!authenticatedUser) {
        disconnectSocket();
        return;
      }
      connectSocket({
        onSessionRevoked: () => {
          clearAccessToken();
          disconnectSocket();
          setUser(null);
        },
        onProviderStatusUpdated: (payload) => {
          if (payload?.user) {
            setUser(payload.user);
          } else {
            reloadUser().catch(() => {});
          }
        }
      });
    },
    [reloadUser]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      const restoredUser = await refreshSession();
      if (active) {
        setUser(restoredUser);
        syncSocketSession(restoredUser);
        setIsLoading(false);
      }
    })();
    return () => {
      active = false;
      disconnectSocket();
    };
  }, [syncSocketSession]);

  const login = useCallback(
    async (credentials) => {
      const data = await authService.login(credentials);
      setUser(data.user);
      syncSocketSession(data.user);
      return data.user;
    },
    [syncSocketSession]
  );

  const registerCustomer = useCallback(async (payload) => {
    return authService.registerCustomer(payload);
  }, []);

  const registerProvider = useCallback(async (payload) => {
    return authService.registerProvider(payload);
  }, []);

  const verifyEmail = useCallback(
    async (payload) => {
      const data = await authService.verifyEmail(payload);
      if (data?.user) {
        setUser(data.user);
        syncSocketSession(data.user);
      }
      return data;
    },
    [syncSocketSession]
  );

  const resendVerification = useCallback(async (payload) => {
    return authService.resendVerification(payload);
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      clearAccessToken();
      disconnectSocket();
      setUser(null);
    }
  }, []);

  const value = {
    user,
    isAuthenticated: Boolean(user),
    isLoading,
    login,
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
