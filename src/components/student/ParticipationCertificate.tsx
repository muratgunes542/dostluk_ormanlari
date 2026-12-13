import React from 'react';
import { Printer, TreeDeciduous, Award, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useScience } from '../../context/ScienceContext';
import { MOCK_SCHOOLS, MOCK_CORES } from '../../services/mockDataService';

export const ParticipationCertificate: React.FC = () => {
  const { currentUser } = useAuth();
  const { questions, observations } = useScience();

  if (!currentUser) {
    return (
      <div className="max-w-5xl mx-auto nature-card p-8 bg-white border border-emerald-200 rounded-2xl shadow-md text-center space-y-4">
        <div className="w-12 h-12 bg-amber-100 text-amber-800 rounded-full flex items-center justify-center mx-auto">
          <Award className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Katılım Belgesi İçin Oturum Gerekli</h2>
        <p className="text-xs text-slate-600">
          Bilimsel araştırma katılım belgenizi görüntülemek için lütfen öğrenci olarak oturum açın.
        </p>
      </div>
    );
  }

  // Rule 2: Dynamic Active Student and School
  const studentQuestions = questions.filter(q => q.student_id === 'stu-001' || currentUser.role === 'STUDENT');
  const studentObservations = observations.filter(o => o.student_id === 'stu-001' || currentUser.role === 'STUDENT');

  const currentSchool = MOCK_SCHOOLS.find(s => s.id === currentUser.school_id) || MOCK_SCHOOLS[0];

  // Dynamic Cores strictly worked on by the active student based on actual records
  const participatedCoreIds = new Set([
    ...studentQuestions.map(q => q.core_id),
    ...studentObservations.map(o => o.core_id)
  ]);

  const participatedCores = MOCK_CORES.filter(c => participatedCoreIds.has(c.id));

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 print:max-w-none print:w-full print:p-0">

      {/* Action Toolbar (Hidden in Print) */}
      <div className="flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <Award className="w-7 h-7 text-amber-600" />
            <span>🏅 Bilimsel Araştırma Katılım Belgesi</span>
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Dostluk Ormanları doğa araştırmaları sürecine dürüst katılımınızı belgeleyen resmi çıktı.
          </p>
        </div>

        <button
          onClick={handlePrint}
          className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Printer className="w-4 h-4" />
          <span>🖨️ Katılım Belgesini Yazdır (A4 Landscape)</span>
        </button>
      </div>

      {/* CERTIFICATE CONTAINER (A4 LANDSCAPE PRINTABLE) */}
      <div className="nature-card p-10 bg-gradient-to-b from-emerald-50/60 via-white to-amber-50/40 border-8 border-emerald-900/30 rounded-3xl shadow-2xl relative overflow-hidden print:border-8 print:border-emerald-900 print:shadow-none print:m-0 print:rounded-none">

        {/* DEMO WATERMARK / BADGE */}
        <div className="absolute top-6 right-6 bg-amber-500 text-slate-950 text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-wider shadow-sm z-10">
          🧪 DEMO ORTAMI — SENTETİK KATILIM KAYDI
        </div>

        {/* BORDER INNER ACCENT */}
        <div className="border-2 border-emerald-800/20 p-8 rounded-2xl space-y-8 text-center relative z-0 bg-white/80 backdrop-blur-xs">

          {/* HEADER BRANDING */}
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 bg-emerald-900 text-emerald-100 px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest">
              <TreeDeciduous className="w-4 h-4 text-emerald-300" />
              <span>DOSTLUK ORMANLARI PLATFORMU</span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-emerald-950 uppercase pt-2">
              BİLİMSEL ARAŞTIRMA KATILIM BELGESİ
            </h2>

            <p className="text-xs text-emerald-700 font-semibold tracking-wider italic">
              “Ağacımız ortak, amacımız ortak, bilimimiz ortak.”
            </p>
          </div>

          {/* MAIN CERTIFICATE STATEMENT */}
          <div className="max-w-2xl mx-auto space-y-4 py-4">
            <p className="text-xs text-slate-600 uppercase tracking-widest font-bold">
              Bu Belge
            </p>

            <h3 className="text-3xl sm:text-4xl font-black text-emerald-900 border-b-2 border-amber-500/80 pb-2 inline-block px-8">
              {currentUser.name}
            </h3>

            <p className="text-xs sm:text-sm text-slate-800 leading-relaxed font-medium">
              adlı öğrencinin, <strong>{currentSchool.name}</strong> bünyesinde Dostluk Ormanları projesinin bilimsel araştırma ve doğa gözlemi sürecine katılımını belgelemek amacıyla düzenlenmiştir.
            </p>
          </div>

          {/* PARTICIPATED CORES */}
          {participatedCores.length > 0 && (
            <div className="bg-emerald-50/80 p-4 rounded-xl border border-emerald-200 max-w-2xl mx-auto space-y-2 text-xs">
              <span className="font-bold text-emerald-900 text-[11px] block uppercase tracking-wider">
                Katılım Sağlanan Bilimsel Çekirdek Alanları:
              </span>
              <div className="flex flex-wrap justify-center gap-2 font-semibold text-emerald-800">
                {participatedCores.map(c => (
                  <span key={c.id} className="bg-white border border-emerald-200 px-3 py-1 rounded-lg shadow-2xs">
                    {c.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* FOOTER DETAILS & SEALS */}
          <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-600 gap-4">

            <div className="text-left space-y-1">
              <p><strong>Okul:</strong> {currentSchool.name}</p>
              <p><strong>Sınıf / Düzey:</strong> {currentUser.grade_level || '5-6'}. Sınıf</p>
            </div>

            <div className="flex items-center gap-2 bg-amber-50 px-4 py-2 rounded-xl border border-amber-200">
              <ShieldCheck className="w-5 h-5 text-amber-600 shrink-0" />
              <div className="text-left text-[11px]">
                <p className="font-bold text-amber-950">Dostluk Ormanları Proje Kurulu</p>
                <p className="text-amber-800">Saha ve Doğa Eğitimi Birimi</p>
              </div>
            </div>

            <div className="text-right space-y-1">
              <p><strong>Belge Düzenleme Tarihi:</strong> 08.10.2026</p>
              <p><strong>Belge Statüsü:</strong> <span className="font-bold text-amber-700">DEMO VERİSİ</span></p>
            </div>

          </div>

        </div>

      </div>

    </div>
  );
};
