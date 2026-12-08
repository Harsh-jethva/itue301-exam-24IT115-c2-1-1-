import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { setUnauthorizedHandler } from '../services/apiClient';
import { loginUser, registerPatient } from '../services/clinicService';

const AUTH_STORAGE_KEY = 'medislot_auth';

const AuthContext = createContext(null);

function loadInitialAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) {
      return { user: null, token: null, role: null };
    }
    const parsed = JSON.parse(raw);
    if (parsed && parsed.token && parsed.user) {
      return {
        user: parsed.user,
        token: parsed.token,
        role: parsed.role || parsed.user.role || 'patient',
      };
    }
  } catch {
    // Fallback to unauthenticated state if storage is unreadable
  }
  return { user: null, token: null, role: null };
}

export function AuthProvider({ children }) {
  const [authState, setAuthState] = useState(loadInitialAuth);
  const [sessionMessage, setSessionMessage] = useState('');

  const persistAuth = useCallback((nextState) => {
    setAuthState(nextState);
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const logout = useCallback((reason = '') => {
    setAuthState({ user: null, token: null, role: null });
    setSessionMessage(typeof reason === 'string' ? reason : '');
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      logout(msg || 'Session expired. Please sign in again.');
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const login = useCallback(
    async (credentialsOrUser, providedToken) => {
      setSessionMessage('');
      let nextState;

      if (credentialsOrUser && credentialsOrUser.user && credentialsOrUser.token) {
        nextState = {
          user: credentialsOrUser.user,
          token: credentialsOrUser.token,
          role: credentialsOrUser.role || credentialsOrUser.user.role || 'patient',
        };
      } else if (providedToken) {
        nextState = {
          user: credentialsOrUser,
          token: providedToken,
          role: credentialsOrUser?.role || 'patient',
        };
      } else {
        const result = await loginUser({
          email: credentialsOrUser?.email?.trim(),
          password: credentialsOrUser?.password,
        });
        nextState = {
          user: result.user,
          token: result.token,
          role: result.user?.role || 'patient',
        };
      }

      persistAuth(nextState);
      return nextState;
    },
    [persistAuth]
  );

  const register = useCallback(async ({ name, email, password, phone }) => {
    setSessionMessage('');
    return registerPatient({ name, email, password, phone });
  }, []);

  const value = {
    user: authState.user,
    token: authState.token,
    role: authState.role,
    sessionMessage,
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
