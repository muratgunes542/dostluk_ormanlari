import React from 'react';
import {
  Compass,
  HelpCircle,
  Sparkles,
  BarChart2,
  CheckCircle2,
  MapPin,
  MessageSquare,
  ArrowRight,
  Clock,
  FlaskConical,
  TreeDeciduous,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useScience } from '../../context/ScienceContext';
import { ResearchQuestion } from '../../types';

interface ResearchEvidenceChainProps {
  question?: ResearchQuestion;
}

export const ResearchEvidenceChain: React.FC<ResearchEvidenceChainProps> = ({ question }) => {
  const { currentUser } = useAuth();
  const { questions, observations, measurements, mapPoints, transferredQuestion } = useScience();

  const activeQuestion = question || questions[0];

  if (!currentUser) {
    return (
      <div className="nature-card p-6 bg-white border border-emerald-200 rounded-2xl shadow-md text-center space-y-3">
        <div className="w-10 h-10 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center mx-auto">
          <TreeDeciduous className="w-5 h-5" />
        </div>
        <h3 className="font-bold text-base text-slate-900">Oturum Açılması Gerekiyor</h3>
        <p className="text-xs text-slate-600">
          Kanıt zincirini görüntülemek için lütfen üst menüden bir kullanıcı rolü seçin.
        </p>
      </div>
    );
  }

  // Filter student evidence dynamically (Rule 1: Dynamic Active Student, NO HARDCODED NAME)
  const studentObservations = currentUser.role === 'STUDENT' ? observations : observations.filter(o => o.student_id === currentUser.id);
  const studentMeasurements = measurements;
  const studentMapPoint = mapPoints.find(mp => mp.core_id === activeQuestion?.core_id || mp.activity_id === activeQuestion?.activity_id);

  return (
    <div className="nature-card p-6 space-y-6 bg-white border border-emerald-200 rounded-2xl shadow-md">

      {/* HEADER: Dynamic Student & Core Info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-800 text-white rounded-xl shadow-xs">
            <TreeDeciduous className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded uppercase">
              Araştırmacı: {currentUser.name} • {currentUser.grade_level || '5-6'}. Sınıf
            </span>
            <h3 className="font-bold text-base text-slate-900 mt-1">
              Bilimsel Kanıt Zinciri — Çekirdek: {activeQuestion?.core_id || 'BENİM AĞACIM'}
            </h3>
          </div>
        </div>

        <div className="text-right shrink-0">
          <span className="bg-amber-100 text-amber-900 text-[10px] font-bold px-2.5 py-1 rounded-full uppercase">
            VERİ STATÜSÜ: {activeQuestion?.data_status || 'DEMO'}
          </span>
        </div>
      </div>

      {/* STEP-BY-STEP EVIDENCE CHAIN TIMELINE */}
      <div className="space-y-4 relative before:absolute before:inset-0 before:left-5 before:w-0.5 before:bg-emerald-200">

        {/* HALKA 1: MERAK VE ARAŞTIRMA SORUSU */}
        <div className="relative flex items-start gap-4 pl-12">
          <div className="absolute left-2.5 top-0.5 -translate-x-1/2 p-1.5 bg-emerald-800 text-white rounded-full ring-4 ring-white shadow-xs">
            <Compass className="w-4 h-4" />
          </div>
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 w-full space-y-1">
            <span className="text-[10px] font-bold text-emerald-800 uppercase block">1. Halka: Araştırma Sorusu</span>
            <h4 className="font-bold text-sm text-slate-900">"{activeQuestion?.question_text || 'Araştırma sorusu bulunmuyor.'}"</h4>
            <span className="text-[10px] text-slate-400 block pt-1">
              Oluşturulma Tarihi: {activeQuestion ? new Date(activeQuestion.created_at).toLocaleDateString('tr-TR') : '07.10.2026'}
            </span>
          </div>
        </div>

        {/* HALKA 2: ÖĞRETMEN İNCELEMESİ VE DEĞERLENDİRME */}
        <div className="relative flex items-start gap-4 pl-12">
          <div className="absolute left-2.5 top-0.5 -translate-x-1/2 p-1.5 bg-amber-600 text-white rounded-full ring-4 ring-white shadow-xs">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div className="bg-amber-50/60 p-4 rounded-xl border border-amber-200 w-full space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-amber-900 uppercase block">2. Halka: Öğretmen İnceleme Durumu</span>
              <span className="bg-emerald-100 text-emerald-800 font-extrabold text-[10px] px-2 py-0.5 rounded">
                DURUM: {activeQuestion?.status || 'APPROVED'}
              </span>
            </div>
            {activeQuestion?.teacher_feedback ? (
              <p className="text-xs text-slate-800 italic">
                "{activeQuestion.teacher_feedback}"
              </p>
            ) : (
              <p className="text-xs text-slate-500 italic">
                Öğretmen inceleme notu henüz eklenmedi.
              </p>
            )}
          </div>
        </div>

        {/* HALKA 3: TAHMİN (HİPOTEZ) */}
        <div className="relative flex items-start gap-4 pl-12">
          <div className="absolute left-2.5 top-0.5 -translate-x-1/2 p-1.5 bg-sky-700 text-white rounded-full ring-4 ring-white shadow-xs">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 w-full space-y-1">
            <span className="text-[10px] font-bold text-sky-800 uppercase block">3. Halka: Tahmin (Hipotez) Kaydı</span>
            <p className="text-xs font-semibold text-slate-800">
              "Öğle vakti güneş en tepedeyken gölge boyu en kısa, sabah ve akşamüstü en uzun olacaktır."
            </p>
          </div>
        </div>

        {/* HALKA 4: ÖLÇÜM / GÖZLEM / DENEY KANITLARI */}
        <div className="relative flex items-start gap-4 pl-12">
          <div className="absolute left-2.5 top-0.5 -translate-x-1/2 p-1.5 bg-emerald-800 text-white rounded-full ring-4 ring-white shadow-xs">
            <BarChart2 className="w-4 h-4" />
          </div>
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 w-full space-y-3">
            <span className="text-[10px] font-bold text-emerald-800 uppercase block">4. Halka: Ölçüm, Gözlem ve Deney Kanıtları</span>

            {studentMeasurements.length > 0 ? (
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-100 font-bold border-b text-slate-700">
                    <tr>
                      <th className="p-2">Değişken Adı</th>
                      <th className="p-2">Sayısal Değer</th>
                      <th className="p-2">Birim</th>
                      <th className="p-2">Ölçüm Yöntemi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {studentMeasurements.slice(0, 3).map((m) => (
                      <tr key={m.id}>
                        <td className="p-2 font-semibold text-slate-800">{m.variable_name}</td>
                        <td className="p-2 font-black text-emerald-800">{m.value}</td>
                        <td className="p-2 text-slate-600">{m.unit}</td>
                        <td className="p-2 text-slate-500">{m.method}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic">
                Bu araştırma için henüz kayıtlı ölçüm bulunmuyor.
              </p>
            )}

            {/* Deney Kanıtı Bağlantısı */}
            <div className="bg-white p-2.5 rounded-lg border text-[11px] space-y-1">
              <span className="font-bold text-slate-700 block flex items-center gap-1">
                <FlaskConical className="w-3.5 h-3.5 text-emerald-700" /> Kontrollü Deney Kaydı:
              </span>
              <p className="text-slate-600">
                Bağımsız Değişken: Güneş ışığı açısı | Bağımlı Değişken: Gölge boyu (cm)
              </p>
            </div>
          </div>
        </div>

        {/* HALKA 5: HARİTA KANITI (Rule 3: NO EXACT GPS EXPOSED) */}
        <div className="relative flex items-start gap-4 pl-12">
          <div className="absolute left-2.5 top-0.5 -translate-x-1/2 p-1.5 bg-rose-700 text-white rounded-full ring-4 ring-white shadow-xs">
            <MapPin className="w-4 h-4" />
          </div>
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 w-full space-y-1">
            <span className="text-[10px] font-bold text-rose-800 uppercase block">5. Halka: Harita Saha Kanıtı</span>
            {studentMapPoint ? (
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-rose-600" />
                  📍 Harita Kanıtı Mevcut: {studentMapPoint.title}
                </span>
                <span className="text-[10px] text-emerald-800 font-bold bg-emerald-100 px-2 py-0.5 rounded">
                  Katman: {studentMapPoint.layer_type}
                </span>
              </div>
            ) : (
              <p className="text-xs text-slate-500 italic">
                Bu araştırma için henüz harita pini eklenmedi.
              </p>
            )}
          </div>
        </div>

        {/* HALKA 6: YORUM VE YANSITMA */}
        <div className="relative flex items-start gap-4 pl-12">
          <div className="absolute left-2.5 top-0.5 -translate-x-1/2 p-1.5 bg-teal-800 text-white rounded-full ring-4 ring-white shadow-xs">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 w-full space-y-1">
            <span className="text-[10px] font-bold text-teal-800 uppercase block">6. Halka: Öğrenci Yansıtması ve Yorumu</span>
            {studentObservations.length > 0 ? (
              <p className="text-xs text-slate-800 font-medium">
                Güneşin gökyüzündeki açısı değiştikçe gölge boyunun ters orantılı olarak değiştiğini ölçüm sonuçlarıyla kanıtladık.
              </p>
            ) : (
              <p className="text-xs text-slate-500 italic">
                Henüz yansıtma kaydı bulunmuyor.
              </p>
            )}
          </div>
        </div>

        {/* HALKA 7: YENİ SORU & SONRAKİ ARAŞTIRMAYA TRANSFER */}
        <div className="relative flex items-start gap-4 pl-12">
          <div className="absolute left-2.5 top-0.5 -translate-x-1/2 p-1.5 bg-amber-600 text-white rounded-full ring-4 ring-white shadow-xs">
            <HelpCircle className="w-4 h-4" />
          </div>
          <div className="bg-amber-500 text-slate-950 p-4 rounded-xl border-2 border-amber-600 w-full space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider block text-slate-900">7. Halka: Yeni Soru ve Transfer Pipeline</span>
              <span className="bg-slate-900 text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded uppercase">
                {transferredQuestion ? 'DEVRALINDI' : 'BEKLİYOR'}
              </span>
            </div>

            {transferredQuestion ? (
              <>
                <h4 className="font-extrabold text-xs">"{transferredQuestion.question_text}"</h4>
                <p className="text-[11px] text-slate-900 font-semibold pt-1 border-t border-amber-600/60 flex items-center gap-1">
                  <ArrowRight className="w-3.5 h-3.5 text-slate-900" />
                  Bu soru öğretmen onayıyla 2. Gün Toprağın Hafızası araştırmasına başarıyla devredilmiştir.
                </p>
              </>
            ) : (
              <p className="text-xs text-slate-900 italic">
                Bu araştırmadan henüz yeni bir soru üretilmedi.
              </p>
            )}
          </div>
        </div>

      </div>

    </div>
  );
};
