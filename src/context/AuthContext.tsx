import React, { createContext, useContext, useState } from 'react';
import { UserProfile, UserRole } from '../types';
import { MOCK_USERS } from '../services/mockDataService';

interface AuthContextType {
  currentUser: UserProfile;
  currentRole: UserRole;
  switchRole: (role: UserRole) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentRole, setCurrentRole] = useState<UserRole>(() => {
    return (localStorage.getItem('dostluk_role') as UserRole) || 'STUDENT';
  });

  const [currentUser, setCurrentUser] = useState<UserProfile>(() => {
    const role = (localStorage.getItem('dostluk_role') as UserRole) || 'STUDENT';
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
    return MOCK_USERS[0];
  });

  const switchRole = (role: UserRole) => {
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
    } else {
      setCurrentUser(MOCK_USERS[0]);
    }
  };

  // Shared Device Logout Handler
  const logout = () => {
    localStorage.removeItem('dostluk_role');
    switchRole('DEMO_VIEWER');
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
