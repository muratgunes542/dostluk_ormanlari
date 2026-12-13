import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserProfile, UserRole } from '../types';

interface AuthContextType {
  currentUser: UserProfile | null;
  currentRole: UserRole | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  switchRole: (role: UserRole | null) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const ROLE_EMAILS: Record<UserRole, string> = {
  STUDENT: 'ada@demo.dostluk.org',
  TEACHER: 'selin@demo.dostluk.org',
  ADMIN: 'admin@dostluk.org',
  DEMO_VIEWER: 'viewer@demo.dostluk.org',
  SCHOOL_ADMIN: 'admin@dostluk.org'
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [currentRole, setCurrentRole] = useState<UserRole | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Check active session on initial mount via secure API
  useEffect(() => {
    let isMounted = true;
    async function checkSession() {
      try {
        const res = await fetch('/api/auth/session', {
          method: 'GET',
          credentials: 'include'
        });
        if (res.ok) {
          const data = await res.json();
          if (data.authenticated && data.user && isMounted) {
            setCurrentUser(data.user);
            setCurrentRole(data.user.role);
          }
        }
      } catch (err) {
        console.error('Session check failed:', err);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }
    checkSession();
    return () => {
      isMounted = false;
    };
  }, []);

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
        credentials: 'include'
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.user) {
          setCurrentUser(data.user);
          setCurrentRole(data.user.role);
          return true;
        }
      }
      return false;
    } catch (err) {
      console.error('Login request failed:', err);
      return false;
    }
  };

  const switchRole = async (role: UserRole | null) => {
    if (!role) {
      await logout();
      return;
    }

    const email = ROLE_EMAILS[role];
    if (email) {
      const password = prompt(`"${role}" (${email}) hesabı ile giriş yapmak için şifrenizi girin:`);
      if (!password) return;
      const success = await login(email, password);
      if (!success) {
        alert('Giriş başarısız! E-posta veya şifre hatalı.');
      }
    }
  };

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include'
      });
    } catch (err) {
      console.error('Logout request failed:', err);
    } finally {
      setCurrentUser(null);
      setCurrentRole(null);
    }
  };

  return (
    <AuthContext.Provider value={{ currentUser, currentRole, isLoading, login, switchRole, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
