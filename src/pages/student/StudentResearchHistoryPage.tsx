import React from 'react';
import { ResearchEvidenceChain } from '../../components/common/ResearchEvidenceChain';
import { Compass, BookOpen } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const StudentResearchHistoryPage: React.FC = () => {
  const { currentUser } = useAuth();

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
