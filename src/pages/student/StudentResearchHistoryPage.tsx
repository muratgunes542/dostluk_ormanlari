import React from 'react';
import { ResearchEvidenceChain } from '../../components/common/ResearchEvidenceChain';
import { Compass, BookOpen } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const StudentResearchHistoryPage: React.FC = () => {
  const { currentUser } = useAuth();

  if (!currentUser) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 nature-card bg-white border border-emerald-200 rounded-2xl shadow-md text-center space-y-4">
        <div className="w-12 h-12 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center mx-auto">
          <BookOpen className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Oturum Açılması Gerekiyor</h2>
        <p className="text-xs text-slate-600">
          Araştırma geçmişinizi görüntülemek için lütfen oturum açın.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="border-b pb-4">
        <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
          <BookOpen className="w-7 h-7 text-emerald-700" />
          <span>🔗 Araştırma Geçmişi ve Kanıt Zinciri</span>
        </h1>
        <p className="text-xs text-slate-600 mt-1">
          {currentUser.name} • Dostluk Ormanları sürecinde gerçekleştirdiğin kırılmamış tüm bilimsel araştırma halkaları.
        </p>
      </div>

      <ResearchEvidenceChain />
    </div>
  );
};
