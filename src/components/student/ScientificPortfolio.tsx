import React, { useEffect, useState } from 'react';
import {
  Printer,
  TreeDeciduous,
  Award,
  BarChart2,
  BookOpen,
  Bot,
  Compass,
  AlertCircle
} from 'lucide-react';
import { ResponsiveContainer as ReResponsive, RadarChart as ReRadarChart, PolarGrid as ReGrid, PolarAngleAxis as ReAngleAxis, PolarRadiusAxis as ReRadiusAxis, Radar as ReRadar } from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { useScience } from '../../context/ScienceContext';

export const ScientificPortfolio: React.FC = () => {
  const { currentUser } = useAuth();
  const { questions, observations, measurements, mapPoints, rubricScores, transferredQuestion } = useScience();
  const [researchContext,setResearchContext]=useState<any>(null);
  useEffect(()=>{fetch('/api/research/context',{credentials:'include'}).then(async r=>{if(!r.ok)throw new Error();setResearchContext(await r.json());}).catch(()=>setResearchContext(null));},[]);

  if (!currentUser) {
    return (
      <div className="max-w-5xl mx-auto nature-card p-8 bg-white border border-emerald-200 rounded-2xl shadow-md text-center space-y-4">
        <div className="w-12 h-12 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center mx-auto">
          <BookOpen className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Portfolyo İçin Oturum Gerekli</h2>
        <p className="text-xs text-slate-600">
          Öğrenci bilimsel araştırma portfolyonuzu görüntülemek için lütfen oturum açın.
        </p>
      </div>
    );
  }

  // Rule 1: Dynamic Active Student Filtering
  const studentQuestions = currentUser.role === 'STUDENT' ? questions : [];
  const studentObservations = currentUser.role === 'STUDENT' ? observations : [];
  const studentObservationIds = new Set(studentObservations.map(o=>o.id));
  const studentMeasurements = measurements.filter(m=>studentObservationIds.has(m.observation_id));
  const studentMapPoints = mapPoints;

  // Rule 4: Dynamic Rubric Score Filtering for Currently Active Student
  const studentRubrics = currentUser.role === 'STUDENT' ? rubricScores : [];

  // Compute Radar Chart data ONLY if student rubrics exist
  const hasRubrics = studentRubrics.length > 0;

  const radarData = (researchContext?.dimensions||[]).flatMap((dim:any) => {
    const dimRubrics = studentRubrics.filter(r => r.dimension_id === dim.id);
    if (!dimRubrics.length) return [];
    const avgScore = dimRubrics.reduce((acc, curr) => acc + curr.score, 0) / dimRubrics.length;
    return {
      dimension: dim.name.replace('Bilimsel ', ''),
      score: avgScore
    };
  });

  // Dynamic Student School
  const currentSchool = researchContext?.school;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 print:max-w-none print:w-full print:p-0">

      {/* Action Toolbar (Hidden in Print) */}
      <div className="flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
            <Award className="w-6 h-6 text-emerald-700" />
            <span>📜 Öğrenci Bilimsel Araştırma Portfolyosu</span>
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            {currentUser.name} • 5 Günlük Doğa ve Bilim Araştırma Gelişim Raporu
          </p>
        </div>

        <button
          onClick={handlePrint}
          className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>🖨️ Portfolyoyu Yazdır / PDF</span>
        </button>
      </div>

      {/* Official Print Header */}
      <div className="hidden print:block text-center border-b-2 border-slate-800 pb-4 mb-6 space-y-1">
        <h1 className="text-xl font-black text-slate-900">TÜBİTAK 4004 DOSTUK ORMANLARI PROJESİ</h1>
        <h2 className="text-base font-bold text-slate-700">Öğrenci Bilimsel Gelişim ve Kanıt Portfolyosu</h2>
        <p className="text-xs text-slate-600">
          Katılımcı: <strong>{currentUser.name}</strong> | Okul: <strong>{currentSchool?.name || 'Dostluk Ormanları Okulu'}</strong>
        </p>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="nature-card p-4 bg-white border border-emerald-200 rounded-2xl shadow-xs space-y-1">
          <span className="text-[10px] font-bold text-slate-500 uppercase">Araştırma Soruları</span>
          <p className="text-2xl font-black text-slate-900">{studentQuestions.length}</p>
        </div>
        <div className="nature-card p-4 bg-white border border-emerald-200 rounded-2xl shadow-xs space-y-1">
          <span className="text-[10px] font-bold text-slate-500 uppercase">Saha Gözlemleri</span>
          <p className="text-2xl font-black text-emerald-800">{studentObservations.length}</p>
        </div>
        <div className="nature-card p-4 bg-white border border-emerald-200 rounded-2xl shadow-xs space-y-1">
          <span className="text-[10px] font-bold text-slate-500 uppercase">Nicel Ölçümler</span>
          <p className="text-2xl font-black text-amber-800">{studentMeasurements.length}</p>
        </div>
        <div className="nature-card p-4 bg-white border border-emerald-200 rounded-2xl shadow-xs space-y-1">
          <span className="text-[10px] font-bold text-slate-500 uppercase">Harita Pinleri</span>
          <p className="text-2xl font-black text-rose-800">{studentMapPoints.length}</p>
        </div>
      </div>

      {/* Rubric Evaluation Radar Chart */}
      <div className="nature-card p-6 bg-white border border-emerald-200 rounded-2xl shadow-md space-y-4">
        <div className="flex items-center justify-between border-b pb-3">
          <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
            <BarChart2 className="w-5 h-5 text-emerald-700" />
            <span>9 Öğrenme Boyutu Gelişim Radar Grafiği</span>
          </h2>
          <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full uppercase">
            Öğretmen Değerlendirmesi
          </span>
        </div>

        {hasRubrics ? (
          <div className="h-72 w-full flex items-center justify-center">
            <ReResponsive width="100%" height="100%">
              <ReRadarChart cx="50%" cy="50%" outerRadius={90} data={radarData}>
                <ReGrid stroke="#e2e8f0" />
                <ReAngleAxis dataKey="dimension" tick={{ fill: '#334155', fontSize: 11, fontWeight: 'bold' }} />
                <ReRadiusAxis angle={30} domain={[0, 4]} />
                <ReRadar name="Öğrenci Puanı" dataKey="score" stroke="#047857" fill="#10b981" fillOpacity={0.6} />
              </ReRadarChart>
            </ReResponsive>
          </div>
        ) : (
          <div className="py-12 text-center text-slate-500 text-xs space-y-2 bg-slate-50 rounded-xl border border-dashed border-slate-300">
            <AlertCircle className="w-6 h-6 text-amber-600 mx-auto" />
            <p>Henüz öğretmen tarafından girilmiş rubrik değerlendirme puanı bulunmuyor.</p>
          </div>
        )}
      </div>

      {/* Evidence & Active Research Questions */}
      <div className="nature-card p-6 bg-white border border-emerald-200 rounded-2xl shadow-md space-y-4">
        <h2 className="font-bold text-sm text-slate-900 border-b pb-3 flex items-center gap-2">
          <TreeDeciduous className="w-5 h-5 text-emerald-700" />
          <span>Araştırma Soruları ve Kanıt Zinciri Özeti</span>
        </h2>

        <div className="space-y-3">
          {studentQuestions.map(q => (
            <div key={q.id} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
                <span>Gün {q.day_number} • Çekirdek: {q.core_id}</span>
                <span className={`px-2 py-0.5 rounded font-bold ${
                  q.status === 'APPROVED' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                }`}>
                  Durum: {q.status}
                </span>
              </div>
              <p className="text-slate-900 font-bold text-sm">"{q.question_text}"</p>
              {q.teacher_feedback && (
                <div className="bg-emerald-50 p-3 rounded-lg border border-emerald-200 text-emerald-900 space-y-1">
                  <strong className="flex items-center gap-1 font-bold">
                    <Bot className="w-3.5 h-3.5 text-emerald-700" /> Öğretmen Geri Bildirimi:
                  </strong>
                  <p className="italic">"{q.teacher_feedback}"</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Transferred Pipeline Status */}
      {transferredQuestion && (
        <div className="nature-card p-5 bg-amber-50 border border-amber-300 rounded-2xl space-y-2">
          <div className="flex items-center gap-2 text-xs font-black text-amber-950 uppercase">
            <Compass className="w-4 h-4 text-amber-700" />
            <span>Yarınki Araştırmaya Aktarılan Soru (Transfer Halkası)</span>
          </div>
          <p className="text-xs text-amber-900 font-bold">"{transferredQuestion.question_text}"</p>
          <p className="text-[11px] text-amber-800">
            Bu soru öğretmen onayından geçerek sonraki günün doğa araştırma istasyonuna başarıyla devredilmiştir.
          </p>
        </div>
      )}

    </div>
  );
};
