import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, setToken } from '../lib/api';
import { readStoredUser, writeStoredUser, SESSION_EVENT } from '../lib/session';
import { AuthContext } from './AuthContext';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);

  useEffect(() => {
    const sync = (event) => setUser(event.detail ?? null);
    window.addEventListener(SESSION_EVENT, sync);
    return () => window.removeEventListener(SESSION_EVENT, sync);
  }, []);

  const login = useCallback(async (credentials) => {
    const payload = await api.login(credentials);
    setToken(payload.token);
    setUser(payload.data);
    writeStoredUser(payload.data);
    return payload.data;
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    writeStoredUser(null);
  }, []);

  const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
