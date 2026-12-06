import { useCallback, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { AuthContext } from './AuthContext';

const STORAGE_KEY = 'helpyuu.session';

const readStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? null;
  } catch {
    return null;
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);

  const login = useCallback(async (credentials) => {
    const payload = await api.login(credentials);
    setUser(payload.data);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload.data));
    return payload.data;
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
