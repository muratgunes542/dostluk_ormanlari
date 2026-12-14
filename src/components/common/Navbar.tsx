import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  TreeDeciduous,
  Map,
  Users,
  BookOpen,
  HelpCircle,
  ClipboardCheck,
  Shield,
  Award,
  Compass,
  LogIn,
  LogOut,
  User,
  Menu,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  activeClass: string;
  inactiveClass: string;
}

const DEFAULT_ACTIVE = 'bg-emerald-800 text-emerald-100';
const DEFAULT_INACTIVE = 'text-emerald-100 hover:bg-emerald-800/60';

export const Navbar: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUser, currentRole, logout } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const isActive = (path: string) => location.pathname === path;

  const handleLogout = async () => {
    setIsMobileMenuOpen(false);
    await logout();
    navigate('/login');
  };

  const navItems: NavItem[] = [
    {
      to: '/student',
      label: 'Araştırmalarım',
      icon: <TreeDeciduous className="w-4 h-4 text-emerald-400 shrink-0" />,
      activeClass: DEFAULT_ACTIVE,
      inactiveClass: DEFAULT_INACTIVE
    },
    {
      to: '/student/history',
      label: 'Kanıt Zinciri',
      icon: <Compass className="w-4 h-4 text-emerald-300 shrink-0" />,
      activeClass: DEFAULT_ACTIVE,
      inactiveClass: DEFAULT_INACTIVE
    },
    {
      to: '/student/report',
      label: 'Portfolyom',
      icon: <Award className="w-4 h-4 text-amber-400 shrink-0" />,
      activeClass: DEFAULT_ACTIVE,
      inactiveClass: DEFAULT_INACTIVE
    },
    {
      to: '/student/certificate',
      label: 'Katılım Belgem',
      icon: <Award className="w-4 h-4 text-amber-300 shrink-0" />,
      activeClass: 'bg-amber-600 text-white',
      inactiveClass: 'text-amber-200 hover:bg-amber-700/60'
    },
    {
      to: '/map',
      label: 'Bilimsel Harita',
      icon: <Map className="w-4 h-4 text-emerald-400 shrink-0" />,
      activeClass: DEFAULT_ACTIVE,
      inactiveClass: DEFAULT_INACTIVE
    },
    {
      to: '/sister-schools',
      label: 'Kardeş Okullar',
      icon: <Users className="w-4 h-4 text-emerald-400 shrink-0" />,
      activeClass: DEFAULT_ACTIVE,
      inactiveClass: DEFAULT_INACTIVE
    },
    {
      to: '/journal',
      label: 'Doğa Defterim',
      icon: <BookOpen className="w-4 h-4 text-emerald-400 shrink-0" />,
      activeClass: DEFAULT_ACTIVE,
      inactiveClass: DEFAULT_INACTIVE
    },
    {
      to: '/questions',
      label: 'Soru Havuzu',
      icon: <HelpCircle className="w-4 h-4 text-emerald-400 shrink-0" />,
      activeClass: DEFAULT_ACTIVE,
      inactiveClass: DEFAULT_INACTIVE
    }
  ];

  if (currentRole === 'TEACHER' || currentRole === 'ADMIN') {
    navItems.push({
      to: '/teacher',
      label: 'Öğretmen Paneli',
      icon: <ClipboardCheck className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-amber-600 text-white',
      inactiveClass: 'bg-amber-700/80 hover:bg-amber-600 text-amber-50'
    });
  }

  if (currentRole === 'ADMIN') {
    navItems.push({
      to: '/admin',
      label: 'Yönetici Paneli',
      icon: <Shield className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-rose-700 text-white',
      inactiveClass: 'bg-rose-800/80 hover:bg-rose-700 text-rose-50'
    });
  }

  return (
    <header className="bg-emerald-900 text-white shadow-md sticky top-0 z-50 print:hidden">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2.5 min-h-16">

          {/* Logo & Brand Slogan */}
          <Link
            to="/"
            onClick={() => setIsMobileMenuOpen(false)}
            className="flex items-center gap-2.5 sm:gap-3 group min-w-0 shrink-0 max-w-full"
          >
            <div className="bg-emerald-700 p-1.5 sm:p-2 rounded-xl group-hover:bg-emerald-600 transition-colors shrink-0">
              <TreeDeciduous className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-200" />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-sm sm:text-lg tracking-wide text-white block leading-none truncate">
                DOSTLUK ORMANLARI
              </span>
              <span className="text-[10px] text-emerald-300 font-medium tracking-wider uppercase hidden sm:block mt-1 truncate">
                Dijital Bilim ve Doğa Platformu
              </span>
            </div>
          </Link>

          {/* User Status / Login / Logout / Mobile Menu Toggle */}
          <div className="flex items-center gap-2 ml-auto min-w-0 max-w-full print:hidden">
            {currentUser ? (
              <>
                <div
                  className="flex items-center gap-1.5 sm:gap-2 bg-emerald-950/80 px-2.5 sm:px-3 py-1.5 rounded-full border border-emerald-700/50 min-w-0 max-w-[190px] sm:max-w-[280px]"
                  title={`${currentUser.name} (${currentUser.role})`}
                >
                  <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-300 shrink-0" />
                  <span className="text-xs font-bold text-white truncate max-w-[90px] sm:max-w-[140px]">
                    {currentUser.name}
                  </span>
                  <span className="text-[10px] font-extrabold bg-emerald-800 text-emerald-200 px-1.5 sm:px-2 py-0.5 rounded-full uppercase shrink-0">
                    {currentUser.role}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="p-2 bg-rose-900/80 hover:bg-rose-800 text-rose-200 rounded-xl transition-colors cursor-pointer shrink-0 flex items-center gap-1.5"
                  title="Oturumu Kapat"
                  aria-label="Oturumu Kapat"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline text-xs font-semibold">Çıkış</span>
                </button>
              </>
            ) : (
              <Link
                to="/login"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center gap-1.5 px-3 sm:px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-xs font-bold transition-all shadow-sm shrink-0 whitespace-nowrap"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>Giriş Yap</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              className="md:hidden p-2 bg-emerald-800/80 hover:bg-emerald-700 text-emerald-100 rounded-xl transition-colors cursor-pointer shrink-0"
              aria-expanded={isMobileMenuOpen}
              aria-controls="main-navigation"
              aria-label={isMobileMenuOpen ? 'Menüyü Kapat' : 'Menüyü Aç'}
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

        </div>

        {/* Navigation Items */}
        <nav
          id="main-navigation"
          className={`${
            isMobileMenuOpen ? 'grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center' : 'hidden'
          } md:flex md:flex-wrap md:items-center gap-1.5 xl:gap-1 py-2 border-t border-emerald-800/60`}
        >
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setIsMobileMenuOpen(false)}
              className={`flex items-center gap-1.5 xl:gap-1 px-2.5 xl:px-1.5 py-1.5 rounded-lg text-xs font-semibold transition-colors min-w-0 ${
                isActive(item.to) ? item.activeClass : item.inactiveClass
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
};
