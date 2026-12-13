import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { TreeDeciduous, Map, Users, BookOpen, HelpCircle, ClipboardCheck, GraduationCap, Shield, Award, Compass } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';

export const Navbar: React.FC = () => {
  const location = useLocation();
  const { currentRole, switchRole } = useAuth();

  const isActive = (path: string) => location.pathname === path;

  return (
    <header className="bg-emerald-900 text-white shadow-md sticky top-0 z-50 print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">

          {/* Logo & Brand Slogan */}
          <Link to="/" className="flex items-center gap-3 group">
            <div className="bg-emerald-700 p-2 rounded-xl group-hover:bg-emerald-600 transition-colors">
              <TreeDeciduous className="w-6 h-6 text-emerald-200" />
            </div>
            <div>
              <span className="font-bold text-lg tracking-wide text-white block leading-none">
                DOSTLUK ORMANLARI
              </span>
              <span className="text-[10px] text-emerald-300 font-medium tracking-wider uppercase block mt-1">
                Dijital Bilim ve Doğa Platformu
              </span>
            </div>
          </Link>

          {/* Navigation Items */}
          <nav className="hidden md:flex items-center space-x-1 lg:space-x-2">
            <Link
              to="/student"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                isActive('/student') ? 'bg-emerald-800 text-emerald-100' : 'text-emerald-100 hover:bg-emerald-800/60'
              }`}
            >
              <TreeDeciduous className="w-4 h-4 text-emerald-400" />
              <span>Araştırmalarım</span>
            </Link>

            <Link
              to="/student/history"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                isActive('/student/history') ? 'bg-emerald-800 text-emerald-100' : 'text-emerald-100 hover:bg-emerald-800/60'
              }`}
            >
              <Compass className="w-4 h-4 text-emerald-300" />
              <span>Kanıt Zinciri</span>
            </Link>

            <Link
              to="/student/report"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                isActive('/student/report') ? 'bg-emerald-800 text-emerald-100' : 'text-emerald-100 hover:bg-emerald-800/60'
              }`}
            >
              <Award className="w-4 h-4 text-amber-400" />
              <span>Portfolyom</span>
            </Link>

            <Link
              to="/student/certificate"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                isActive('/student/certificate') ? 'bg-amber-600 text-white' : 'text-amber-200 hover:bg-amber-700/60'
              }`}
            >
              <Award className="w-4 h-4 text-amber-300" />
              <span>Katılım Belgem</span>
            </Link>

            <Link
              to="/map"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                isActive('/map') ? 'bg-emerald-800 text-emerald-100' : 'text-emerald-100 hover:bg-emerald-800/60'
              }`}
            >
              <Map className="w-4 h-4 text-emerald-400" />
              <span>Bilimsel Harita</span>
            </Link>

            <Link
              to="/sister-schools"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                isActive('/sister-schools') ? 'bg-emerald-800 text-emerald-100' : 'text-emerald-100 hover:bg-emerald-800/60'
              }`}
            >
              <Users className="w-4 h-4 text-emerald-400" />
              <span>Kardeş Okullar</span>
            </Link>

            <Link
              to="/journal"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                isActive('/journal') ? 'bg-emerald-800 text-emerald-100' : 'text-emerald-100 hover:bg-emerald-800/60'
              }`}
            >
              <BookOpen className="w-4 h-4 text-emerald-400" />
              <span>Doğa Defterim</span>
            </Link>

            <Link
              to="/questions"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                isActive('/questions') ? 'bg-emerald-800 text-emerald-100' : 'text-emerald-100 hover:bg-emerald-800/60'
              }`}
            >
              <HelpCircle className="w-4 h-4 text-emerald-400" />
              <span>Soru Havuzu</span>
            </Link>

            {currentRole === 'TEACHER' || currentRole === 'ADMIN' ? (
              <Link
                to="/teacher"
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  isActive('/teacher') ? 'bg-amber-600 text-white' : 'bg-amber-700/80 hover:bg-amber-600 text-amber-50'
                }`}
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>Öğretmen Paneli</span>
              </Link>
            ) : null}

            {currentRole === 'ADMIN' ? (
              <Link
                to="/admin"
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  isActive('/admin') ? 'bg-rose-700 text-white' : 'bg-rose-800/80 hover:bg-rose-700 text-rose-50'
                }`}
              >
                <Shield className="w-4 h-4" />
                <span>Yönetici Paneli</span>
              </Link>
            ) : null}
          </nav>

          {/* Role Switcher Widget for Demo Testing */}
          <div className="flex items-center gap-2 bg-emerald-950/80 px-3 py-1.5 rounded-full border border-emerald-700/50 print:hidden">
            <GraduationCap className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-[11px] text-emerald-200 hidden lg:inline font-medium">Rol:</span>
            <select
              value={currentRole || ''}
              onChange={(e) => switchRole(e.target.value ? (e.target.value as UserRole) : null)}
              className="bg-emerald-900 text-emerald-100 text-xs font-semibold rounded px-2 py-1 outline-none border border-emerald-700 cursor-pointer"
            >
              <option value="">Rol Seçilmedi (Misafir)</option>
              <option value="STUDENT">Öğrenci (Ada)</option>
              <option value="TEACHER">Öğretmen (Selin Öğr.)</option>
              <option value="ADMIN">Yönetici (Admin)</option>
              <option value="DEMO_VIEWER">Demo İzleyici</option>
            </select>
          </div>

        </div>
      </div>
    </header>
  );
};
