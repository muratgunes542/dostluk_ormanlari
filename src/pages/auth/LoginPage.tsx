import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { TreeDeciduous, Lock, Mail, ShieldAlert, LogIn } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim() || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    const result = await login(email.trim(), password);
    setIsSubmitting(false);

    if (result.success) {
      if (result.role === 'ADMIN' || result.role === 'SCHOOL_ADMIN') {
        navigate('/admin');
      } else if (result.role === 'TEACHER') {
        navigate('/teacher');
      } else {
        navigate('/student');
      }
    } else {
      setErrorMessage(result.error || 'Giriş başarısız! E-posta adresi veya parola hatalı.');
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4 sm:p-6 bg-slate-50">
      <div className="w-full max-w-md bg-white border border-emerald-200 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">

        <div className="text-center space-y-2">
          <div className="inline-flex p-3 bg-emerald-100 rounded-2xl text-emerald-800">
            <TreeDeciduous className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">DOSTLUK ORMANLARI</h1>
          <p className="text-xs font-semibold text-slate-600">
            Dijital Bilim ve Doğa Platformu Kullanıcı Girişi
          </p>
        </div>

        {errorMessage && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-3 text-rose-900 text-xs font-bold animate-pulse">
            <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">Giriş bilgileri bağlı veritabanındaki hesaba ait olmalıdır. Demo hesapları yalnızca ayrı olarak seed edilmiş test veritabanlarında kullanılabilir.</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-800">
              E-posta veya Katılımcı Kodu
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ornek@dostluk.org"
                className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl text-xs text-slate-900 font-semibold focus:ring-2 focus:ring-emerald-600 outline-none"
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-800">
              Parola
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl text-xs text-slate-900 font-semibold focus:ring-2 focus:ring-emerald-600 outline-none"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className={`w-full py-3.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer ${
              isSubmitting ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          >
            {isSubmitting ? (
              <span>Giriş Yapılıyor...</span>
            ) : (
              <>
                <LogIn className="w-4 h-4" />
                <span>Oturum Aç ve Platforma Gir</span>
              </>
            )}
          </button>
        </form>

        <div className="text-center border-t pt-4">
          <span className="text-[11px] text-slate-500 font-medium">
            Güvenli Oturum Koruması • TÜBİTAK 4004 Doğa Eğitimi
          </span>
        </div>

      </div>
    </div>
  );
};
