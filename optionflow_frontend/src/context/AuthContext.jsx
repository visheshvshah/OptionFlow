import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(null);
  const [email, setEmail] = useState('');

  useEffect(() => {
    const storedToken = localStorage.getItem('optionflow_token');
    const storedEmail = localStorage.getItem('optionflow_email');
    if (storedToken) {
      setToken(storedToken);
    }
    if (storedEmail) {
      setEmail(storedEmail);
    }
  }, []);

  const login = useCallback((newToken, newEmail) => {
    setToken(newToken);
    setEmail(newEmail);
    localStorage.setItem('optionflow_token', newToken);
    localStorage.setItem('optionflow_email', newEmail);
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setEmail('');
    localStorage.removeItem('optionflow_token');
    localStorage.removeItem('optionflow_email');
  }, []);

  // Listen for auth-expired events dispatched by the Axios 401 interceptor
  useEffect(() => {
    const handleAuthExpired = () => {
      logout();
      // Navigate to login — using window.location since we're outside Router context
      if (window.location.pathname !== '/login') {
        window.location.href = '/login?session=expired';
      }
    };
    window.addEventListener('optionflow:auth-expired', handleAuthExpired);
    return () => window.removeEventListener('optionflow:auth-expired', handleAuthExpired);
  }, [logout]);

  const value = useMemo(
    () => ({
      token,
      email,
      isAuthenticated: Boolean(token),
      login,
      logout,
    }),
    [token, email, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
};
