import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserProfile, UserRole } from '../types';

interface AuthContextType {
  currentUser: UserProfile | null;
  currentRole: UserRole | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string; role?: UserRole }>;
  switchRole: (role: UserRole | null) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [currentRole, setCurrentRole] = useState<UserRole | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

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

  const login = async (email: string, password: string): Promise<{ success: boolean; error?: string; role?: UserRole }> => {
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
          return { success: true, role: data.user.role };
        }
      }
      if (res.status === 401) return { success: false, error: 'E-posta/katılımcı kodu veya parola hatalı.' };
      else {
        const details = await res.json().catch(() => ({}));
        return { success: false, error: details.error || 'Giriş servisi şu anda isteği tamamlayamadı. Sunucu/veritabanı bağlantısını kontrol edin.' };
      }
    } catch (err) {
      console.error('Login request failed:', err);
      return { success: false, error: 'Giriş sunucusuna ulaşılamadı. Uygulama sunucusunun çalıştığını kontrol edin.' };
    }
  };

  const switchRole = async (role: UserRole | null) => {
    if (!role) {
      await logout();
      return;
    }
    // If role requested is different from current role, redirect to login page
    if (currentUser?.role !== role) {
      await logout();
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
