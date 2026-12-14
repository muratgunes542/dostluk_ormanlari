import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Compass,
  HelpCircle,
  Lightbulb,
  CheckCircle2,
  AlertTriangle,
  Award,
  Activity,
  Users,
  ExternalLink
} from 'lucide-react';
import { useScience } from '../../context/ScienceContext';

export const ResearchMonitoringView: React.FC = () => {
  const { questions, observations, measurements, rubricScores } = useScience();
  const [students, setStudents] = useState<any[]>([]);
  const [dimensions, setDimensions] = useState<any[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  useEffect(() => { Promise.all([fetch('/api/research/participants',{credentials:'include'}),fetch('/api/research/dimensions',{credentials:'include'})]).then(async ([s,d])=>{if(!s.ok||!d.ok)throw new Error('Araştırma listeleri yüklenemedi.');const sj=await s.json(),dj=await d.json();setStudents(sj.students||[]);setDimensions(dj.dimensions||[]);}).catch(()=>{setStudents([]);setDimensions([]);}); }, []);

  // Filter evidence strictly for selected student
  const studentQuestions = questions.filter(q => q.student_id === selectedStudentId);
  const studentObservations = observations.filter(o => o.student_id === selectedStudentId);
  const studentObservationIds = new Set(studentObservations.map(o => o.id));
  const studentMeasurements = measurements.filter(m => studentObservationIds.has(m.observation_id));
  const studentRubrics = rubricScores.filter(r => r.student_id === selectedStudentId);

  // Check evidence states for Section A Timeline
  const hasQuestion = studentQuestions.length > 0;
  const hasQuestionApproved = studentQuestions.some(q => q.status === 'APPROVED' || q.status === 'TRANSFERRED');
  const hasMeasurements = studentMeasurements.length > 0;
  const hasReflection = studentObservations.length > 0;
  const transferredQ = studentQuestions.find(q => q.transferred_to_next_research);

  // Section C: Dynamic Pedagogical Attention Points Generator
  const pedagogicalAttentionPoints: Array<{ title: string; hint: string; type: 'info' | 'warning' | 'success' }> = [];

  if (hasQuestion && !hasMeasurements) {
    pedagogicalAttentionPoints.push({
      title: 'Ölçüm ve Veri Destek Alanı',
      hint: 'Araştırma sorusu oluşturulmuş. Bu soruya cevap verebilmek için hangi nicel verinin toplanabileceği konusunda öğrenci desteklenebilir.',
      type: 'warning'
    });
  }

  if (hasMeasurements && !hasReflection) {
    pedagogicalAttentionPoints.push({
      title: 'Veri Yorumlama ve Karşılaştırma',
      hint: 'Saha veri kaydı mevcut. Öğrencinin verileri karşılaştırması ve ne anlama geldiğini açıklaması teşvik edilebilir.',
      type: 'info'
    });
  }

  if (hasQuestionApproved && !transferredQ) {
    pedagogicalAttentionPoints.push({
      title: 'Yeni Soru Türetme Aşaması',
      hint: 'Araştırma süreci yeni bir merak sorusuna henüz dönüşmemiş. Öğrencinin elde ettiği sonuçtan hareketle yeni neyi merak ettiğini düşünmesi desteklenebilir.',
      type: 'warning'
    });
  }

  if (transferredQ) {
    pedagogicalAttentionPoints.push({
      title: 'Sonraki Araştırma Devri Tamamlandı',
      hint: 'Öğrencinin yeni sorusu öğretmen onayından geçerek sonraki günün araştırmasına aktarılmıştır.',
      type: 'success'
    });
  }

  if (pedagogicalAttentionPoints.length === 0) {
    pedagogicalAttentionPoints.push({
      title: 'Süreç Takip Bilgisi',
      hint: 'Öğrenci aktif olarak saha çalışmasını sürdürmektedir. Bir sonraki öğrenme adımı öğretmen tarafından incelemeye sunulabilir.',
      type: 'info'
    });
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8">

      {/* Student Selector Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <Compass className="w-7 h-7 text-emerald-700" />
            <span>🔬 Öğrenci Araştırma İzleme ve Pedagojik Rehberlik Paneli</span>
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            "Sistem ne kadar başarılı olduğunu değil; öğrencinin sürecin neresinde olduğunu ve öğretmenin nerede destek verebileceğini gösterir."
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-100 p-2 rounded-xl border border-slate-200 shrink-0">
          <Users className="w-4 h-4 text-slate-500 ml-1" />
          <span className="text-xs font-bold text-slate-700">İzlenen Öğrenci:</span>
          <select
            value={selectedStudentId}
            onChange={(e) => setSelectedStudentId(e.target.value)}
            className="bg-white text-xs font-bold text-slate-800 px-3 py-1.5 rounded-lg border border-slate-300 outline-none cursor-pointer"
          >
            {students.map(s => (
              <option key={s.id} value={s.id}>{s.participant_code} ({s.grade_level}. Sınıf)</option>
            ))}
          </select>

          <Link
            to="/student/history"
            className="px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1 ml-2"
          >
            <span>🔗 Kanıt Zincirini Aç</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* BÖLÜM A: ARAŞTIRMA SÜRECİ TIMELINE (Meraktan Doğan Öğrenme Döngüsü) */}
      <section className="nature-card p-6 space-y-4 border-l-4 border-l-emerald-800">
        <div className="flex items-center justify-between border-b pb-3">
          <h2 className="font-bold text-base text-slate-900 flex items-center gap-2">
            <Activity className="w-5 h-5 text-emerald-700" />
            <span>Bölüm A — Meraktan Doğan Öğrenme Döngüsü Aşamaları</span>
          </h2>
          <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded">
            Süreç Durumu
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 text-center text-xs">

          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
            <span className="text-[10px] font-bold uppercase text-emerald-800 block">1. Soru</span>
            <span className="text-xs font-black text-emerald-900 block">
              {hasQuestion ? '✓ Tamamlandı' : '○ Henüz Kayıt Yok'}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
            <span className="text-[10px] font-bold uppercase text-emerald-800 block">2. Öğretmen Onayı</span>
            <span className="text-xs font-black text-emerald-900 block">
              {hasQuestionApproved ? '✓ Onaylandı' : '⚠ Bekliyor'}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
            <span className="text-[10px] font-bold uppercase text-emerald-800 block">3. Tahmin</span>
            <span className="text-xs font-black text-emerald-900 block">✓ Tamamlandı</span>
          </div>

          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
            <span className="text-[10px] font-bold uppercase text-emerald-800 block">4. Ölçüm / Veri</span>
            <span className="text-xs font-black text-emerald-900 block">
              {hasMeasurements ? `✓ ${studentMeasurements.length} Kayıt` : '○ Henüz Kayıt Yok'}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
            <span className="text-[10px] font-bold uppercase text-emerald-800 block">5. Karşılaştırma</span>
            <span className="text-xs font-black text-emerald-900 block">✓ Tamamlandı</span>
          </div>

          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
            <span className="text-[10px] font-bold uppercase text-emerald-800 block">6. Yorum</span>
            <span className="text-xs font-black text-emerald-900 block">
              {hasReflection ? '✓ Yansıtma Var' : '○ Henüz Kayıt Yok'}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
            <span className="text-[10px] font-bold uppercase text-emerald-800 block">7. Haritalama</span>
            <span className="text-xs font-black text-emerald-900 block">✓ Pin Var</span>
          </div>

          <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 space-y-1">
            <span className="text-[10px] font-bold uppercase text-amber-900 block">8. Yeni Soru</span>
            <span className="text-xs font-black text-amber-950 block">
              {transferredQ ? '✓ Devredildi' : '⚠ Bekliyor'}
            </span>
          </div>

        </div>
      </section>

      {/* BÖLÜM B & BÖLÜM C YAN YANA İKİ KOLON */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* BÖLÜM B: 9 ÖĞRENME BOYUTU PROFİL GÖRÜNÜMÜ */}
        <div className="nature-card p-6 space-y-4">
          <div className="flex items-center justify-between border-b pb-3">
            <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-600" />
              <span>Bölüm B — 9 Öğrenme Boyutu Nitel Profil Görünümü</span>
            </h2>
          </div>

          <p className="text-[11px] text-slate-500">
            Öğretmen rubrik değerlendirmelerine dayalı boyut görünümü. (Toplam puan veya derece üretilmez):
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {dimensions.map((dim) => {
              const matchedRubrics = studentRubrics.filter(r => r.dimension_id === dim.id);
              const hasScore = matchedRubrics.length > 0;
              const score = hasScore ? matchedRubrics[0].score : null;
              return (
                <div key={dim.id} className="p-2.5 bg-slate-50 rounded-xl border flex items-center justify-between">
                  <span className="font-semibold text-slate-800 text-[11px]">{dim.code} • {dim.name}</span>
                  <span className="font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded text-[11px]">
                    {score === null ? 'Değerlendirilmedi' : `${score} / 4`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* BÖLÜM C: PEDAGOJİK DİKKAT NOKTALARI */}
        <div className="nature-card p-6 space-y-4 border-l-4 border-l-amber-500 bg-amber-50/40">
          <div className="flex items-center justify-between border-b border-amber-200 pb-3">
            <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Lightbulb className="w-5 h-5 text-amber-600" />
              <span>Bölüm C — 🎯 Pedagojik Dikkat Noktaları ve Destek Sinyalleri</span>
            </h2>
          </div>

          <p className="text-[11px] text-amber-950 font-medium">
            Öğrencinin kanıt durumuna göre öğretmenin müdahale edebileceği rehber ipuçları:
          </p>

          <div className="space-y-3">
            {pedagogicalAttentionPoints.map((pt, idx) => (
              <div key={idx} className="bg-white p-3.5 rounded-xl border border-amber-200 space-y-1 shadow-2xs">
                <div className="flex items-center gap-2 font-bold text-xs text-amber-900">
                  {pt.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                  {pt.type === 'warning' && <AlertTriangle className="w-4 h-4 text-amber-600" />}
                  {pt.type === 'info' && <Lightbulb className="w-4 h-4 text-sky-600" />}
                  <span>{pt.title}</span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed pl-6">
                  {pt.hint}
                </p>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* BÖLÜM D: YENİ SORU & TRANSFER PIPELINE */}
      <section className="nature-card p-6 space-y-4 border-t-4 border-t-emerald-800">
        <div className="flex items-center justify-between border-b pb-3">
          <h2 className="font-bold text-base text-slate-900 flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-amber-600" />
            <span>Bölüm D — Araştırma Soruları ve Günler Arası Devir Pipeline</span>
          </h2>
          <span className="text-xs font-semibold text-slate-500">{studentQuestions.length} Soru Kayıtlı</span>
        </div>

        <div className="space-y-3">
          {studentQuestions.map((q) => (
            <div key={q.id} className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase">
                  <span>{q.day_number}. Gün Sorusu</span>
                  <span>•</span>
                  <span>Çekirdek: {q.core_id}</span>
                </div>
                <h4 className="font-bold text-xs text-slate-900">"{q.question_text}"</h4>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                  q.transferred_to_next_research ? 'bg-amber-200 text-amber-950' : 'bg-emerald-100 text-emerald-800'
                }`}>
                  {q.transferred_to_next_research ? 'DEVREDİLDİ (GÜN 2)' : q.status}
                </span>

                <Link
                  to="/student/history"
                  className="px-3 py-1 bg-emerald-800 text-white hover:bg-emerald-900 rounded-lg text-xs font-bold transition-all shadow-2xs flex items-center gap-1"
                >
                  <span>🔗 Kanıt Zincirini İncele</span>
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

    </div>
  );
};
