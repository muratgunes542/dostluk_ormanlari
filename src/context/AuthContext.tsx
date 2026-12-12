import React, { createContext, useContext, useState } from 'react';
import { UserProfile, UserRole } from '../types';
import { MOCK_USERS } from '../services/mockDataService';

interface AuthContextType {
  currentUser: UserProfile | null;
  currentRole: UserRole | null;
  switchRole: (role: UserRole | null) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // FIND-02 Fix: Initial state does NOT default to 'STUDENT' if dostluk_role is null.
  const [currentRole, setCurrentRole] = useState<UserRole | null>(() => {
    const savedRole = localStorage.getItem('dostluk_role');
    return savedRole ? (savedRole as UserRole) : null; // Unauthenticated guest on fresh load
  });

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    const savedRole = localStorage.getItem('dostluk_role');
    if (!savedRole) return null; // Unauthenticated guest

    const role = savedRole as UserRole;
    if (role === 'TEACHER') return MOCK_USERS[1];
    if (role === 'ADMIN') return {
      id: 'usr-admin-001',
      name: 'Sistem Yöneticisi',
      email: 'admin@dostluk.org',
      role: 'ADMIN',
      school_id: 'sch-001',
      data_status: 'DEMO'
    };
    if (role === 'DEMO_VIEWER') return {
      id: 'usr-demo-001',
      name: 'Demo İzleyici',
      email: 'viewer@demo.dostluk.org',
      role: 'DEMO_VIEWER',
      school_id: 'sch-001',
      data_status: 'DEMO'
    };
    if (role === 'STUDENT') return MOCK_USERS[0];
    return null;
  });

  const switchRole = (role: UserRole | null) => {
    if (!role) {
      setCurrentRole(null);
      setCurrentUser(null);
      localStorage.removeItem('dostluk_role');
      return;
    }

    setCurrentRole(role);
    localStorage.setItem('dostluk_role', role);
    if (role === 'TEACHER') {
      setCurrentUser(MOCK_USERS[1]);
    } else if (role === 'ADMIN') {
      setCurrentUser({
        id: 'usr-admin-001',
        name: 'Sistem Yöneticisi',
        email: 'admin@dostluk.org',
        role: 'ADMIN',
        school_id: 'sch-001',
        data_status: 'DEMO'
      });
    } else if (role === 'DEMO_VIEWER') {
      setCurrentUser({
        id: 'usr-demo-001',
        name: 'Demo İzleyici',
        email: 'viewer@demo.dostluk.org',
        role: 'DEMO_VIEWER',
        school_id: 'sch-001',
        data_status: 'DEMO'
      });
    } else if (role === 'STUDENT') {
      setCurrentUser(MOCK_USERS[0]);
    } else {
      setCurrentUser(null);
    }
  };

  // Shared Device Logout Handler
  const logout = () => {
    localStorage.removeItem('dostluk_role');
    setCurrentRole(null);
    setCurrentUser(null);
  };

  return (
    <AuthContext.Provider value={{ currentUser, currentRole, switchRole, logout }}>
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
