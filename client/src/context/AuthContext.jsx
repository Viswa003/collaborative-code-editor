import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import { disconnectSocket, ensureSocketConnected } from '../services/socket';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await api.auth.me();
        if (active && data.authenticated && data.user) {
          setUser(data.user);
          ensureSocketConnected();
        }
      } catch (err) {
        console.error('Auth check failed:', err.message);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (username, password) => {
    const data = await api.auth.login(username, password);
    setUser(data.user);
    ensureSocketConnected();
    return data.user;
  }, []);

  const signup = useCallback(async (username, password) => {
    const data = await api.auth.signup(username, password);
    setUser(data.user);
    ensureSocketConnected();
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } finally {
      disconnectSocket();
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authenticated: Boolean(user),
        loading,
        login,
        signup,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
