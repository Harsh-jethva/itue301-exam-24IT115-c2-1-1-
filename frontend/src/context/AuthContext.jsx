import { createContext, useCallback, useContext, useState } from 'react';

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

  const login = useCallback((credentialsOrUser, providedToken) => {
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
      const email = credentialsOrUser?.email?.trim() || 'patient@charusat.edu.in';
      const role = credentialsOrUser?.role || 'patient';
      const inferredName =
        credentialsOrUser?.name?.trim() ||
        email.split('@')[0].replace(/[._-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

      nextState = {
        user: {
          name: inferredName,
          email,
          role,
        },
        token: `medislot-token-${Date.now()}`,
        role,
      };
    }

    setAuthState(nextState);
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextState));
    } catch {
      // Ignore storage errors
    }

    return nextState;
  }, []);

  const logout = useCallback(() => {
    const emptyState = { user: null, token: null, role: null };
    setAuthState(emptyState);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const value = {
    user: authState.user,
    token: authState.token,
    role: authState.role,
    login,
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
