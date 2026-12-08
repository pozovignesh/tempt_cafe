import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi, getStoredAuthToken, setStoredAuthToken } from '../js/services/api.js';

const AuthContext = createContext(null);

const CACHED_USER_KEY = 'temptcafe_auth_user_v1';

/** Last signed-in user, kept so the counter keeps working when the server is unreachable. */
function readCachedUser() {
  try {
    const raw = localStorage.getItem(CACHED_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeCachedUser(user) {
  try {
    if (user) {
      localStorage.setItem(CACHED_USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(CACHED_USER_KEY);
    }
  } catch {
    // Ignore storage error
  }
}

/** Authentication provider managing SQLite-backed user sessions. */
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(() => Boolean(getStoredAuthToken()));

  useEffect(() => {
    const token = getStoredAuthToken();
    if (!token) {
      setCheckingAuth(false);
      return;
    }

    let cancelled = false;
    authApi
      .me()
      .then((res) => {
        if (!cancelled) {
          setUser(res.user);
          writeCachedUser(res.user);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        // Server unreachable (offline counter) → keep the cached session so the
        // app still opens with local data instead of kicking the staff out.
        const cachedUser = readCachedUser();
        if (err?.isNetworkError && cachedUser) {
          setUser(cachedUser);
        } else {
          setStoredAuthToken('');
          writeCachedUser(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setCheckingAuth(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const res = await authApi.login(credentials);
    setStoredAuthToken(res.token);
    writeCachedUser(res.user);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    setStoredAuthToken('');
    writeCachedUser(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      checkingAuth,
      login,
      logout,
    }),
    [user, checkingAuth, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
