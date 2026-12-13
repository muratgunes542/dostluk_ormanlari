import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardCheck,
  CheckCircle2,
  HelpCircle,
  Award,
  BarChart2,
  Sparkles,
  Activity,
  FileCheck,
  Compass
} from 'lucide-react';
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar } from 'recharts';
import { useScience } from '../../context/ScienceContext';

// 9 Learning Dimensions Radar Data for Student "Ada"
const RADAR_DATA = [
  { dimension: 'Gözlem', score: 3.5 },
  { dimension: 'Sorgulama', score: 4.0 },
  { dimension: 'Ölçme', score: 3.2 },
  { dimension: 'Deney', score: 3.0 },
  { dimension: 'Kayıt', score: 3.8 },
  { dimension: 'Karşılaştırma', score: 3.4 },
  { dimension: 'Haritalama', score: 3.6 },
  { dimension: 'İletişim', score: 3.5 },
  { dimension: 'Yeni Soru', score: 4.0 }
];

export const TeacherDashboard: React.FC = () => {
  const { questions, evaluateQuestion, observations, measurements } = useScience();

  const [activeTab, setActiveTab] = useState<'QUESTIONS' | 'HYBRID' | 'RADAR'>('QUESTIONS');
  const [selectedQuestionId, setSelectedQuestionId] = useState<string>(questions[0]?.id || 'q-001');
  const [rubricScore, setRubricScore] = useState<number>(4);
  const [feedback, setFeedback] = useState<string>(
    'Dünkü gölge araştırmasından türetilen bu soru mükemmel bir nedensellik ve değişken takibi sorusudur.'
  );
  const [isTransferred, setIsTransferred] = useState<boolean>(true);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);

  const selectedQuestion = questions.find(q => q.id === selectedQuestionId) || questions[0];

  const handleSaveEvaluation = () => {
    if (!selectedQuestion) return;
    evaluateQuestion(
      selectedQuestion.id,
      rubricScore,
      feedback,
      'APPROVED',
      isTransferred
    );
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-amber-700 via-amber-800 to-amber-900 text-white p-6 sm:p-8 rounded-2xl shadow-lg flex items-center justify-between">
        <div className="space-y-2">
          <span className="bg-amber-900/80 text-amber-200 border border-amber-500/40 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
            Selin Öğretmen • Dostluk Ormanları Demo Okulu
          </span>
          <h1 className="text-2xl sm:text-3xl font-black">
            Öğretmen Değerlendirme & Rubrik Modülü
          </h1>
          <p className="text-xs text-amber-100 max-w-2xl">
            "Sistem 'yaptı mı?' sorusunu; öğretmen 'nasıl yaptı?' sorusunu değerlendirir."
          </p>

          <div className="pt-2 flex flex-wrap gap-2">
            <Link
              to="/teacher/monitoring"
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white font-extrabold text-xs rounded-xl transition-all shadow-md"
            >
              <Compass className="w-4 h-4 text-emerald-300" />
              <span>🔬 Öğrenci Araştırma İzleme ve Pedagojik Rehberlik Paneline Git</span>
            </Link>

            <Link
              to="/teacher/observation-form"
              className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs rounded-xl transition-all shadow-md"
            >
              <ClipboardCheck className="w-4 h-4 text-amber-200" />
              <span>📋 Eğitmen Gözlem Formu</span>
            </Link>

            <Link
              to="/teacher/rubric-form"
              className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs rounded-xl transition-all shadow-md"
            >
              <Award className="w-4 h-4 text-amber-200" />
              <span>🌟 Performans Rubrik Formu</span>
            </Link>
          </div>
        </div>
        <ClipboardCheck className="w-16 h-16 text-amber-300/30 hidden md:block" />
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('QUESTIONS')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'QUESTIONS' ? 'bg-amber-700 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <HelpCircle className="w-4 h-4" />
          <span>Soru Değerlendirme & Devir Pipeline ({questions.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('HYBRID')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'HYBRID' ? 'bg-amber-700 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <FileCheck className="w-4 h-4" />
          <span>Saha Ölçüm & Kanıt Doğrulama ("Yaptı mı?" vs "Nasıl yaptı?")</span>
        </button>

        <button
          onClick={() => setActiveTab('RADAR')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'RADAR' ? 'bg-amber-700 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <BarChart2 className="w-4 h-4" />
          <span>Öğrenci Bilimsel Gelişim Radar Profili</span>
        </button>
      </div>

      {/* Tab 1: Soru Değerlendirme Pipeline */}
      {activeTab === 'QUESTIONS' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

          {/* Question List Sidebar */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase text-slate-500 tracking-wider">
              Değerlendirme Bekleyen Soru Havuzu
            </h3>
            <div className="space-y-2">
              {questions.map((q) => (
                <button
                  key={q.id}
                  onClick={() => setSelectedQuestionId(q.id)}
                  className={`w-full p-4 rounded-xl text-left border transition-all ${
                    selectedQuestionId === q.id
                      ? 'bg-amber-50 border-amber-500 shadow-sm'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 mb-1">
                    <span>{q.student_name || 'Ada'} • {q.day_number}. Gün</span>
                    <span className={`px-2 py-0.5 rounded ${
                      q.transferred_to_next_research ? 'bg-amber-200 text-amber-900' : 'bg-emerald-100 text-emerald-800'
                    }`}>
                      {q.transferred_to_next_research ? 'DEVRALINDI' : q.status}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-900 line-clamp-2">
                    "{q.question_text}"
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Active Question Evaluation Form */}
          {selectedQuestion && (
            <div className="lg:col-span-2 nature-card p-6 space-y-4">
              <h2 className="font-bold text-lg text-slate-900 flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-amber-600" />
                <span>Seçili Soru Değerlendirme & Devir Formu</span>
              </h2>

              <div className="bg-slate-50 p-4 rounded-xl border space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-bold text-slate-800">Öğrenci: {selectedQuestion.student_name || 'Ada'}</span>
                  <span>Tarih: {new Date(selectedQuestion.created_at).toLocaleDateString('tr-TR')}</span>
                </div>

                <h3 className="text-base font-bold text-slate-900 bg-white p-3 rounded-lg border border-slate-200">
                  "{selectedQuestion.question_text}"
                </h3>

                {/* Soru Kalitesi 4 Gösterge Kontrolü */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs pt-2">
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-800 bg-emerald-100 p-2 rounded-lg">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Soru Açık Mı? Evet</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-800 bg-emerald-100 p-2 rounded-lg">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Araştırılabilir Mi? Evet</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-800 bg-emerald-100 p-2 rounded-lg">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Ölçülebilir Mi? Evet</span>
                  </div>
                </div>
              </div>

              {/* Rubrik Seviyesi Seçimi */}
              <div className="space-y-3">
                <label className="block text-xs font-bold text-slate-800">
                  Rubrik Seviye Değerlendirmesi (Bilimsel Sorgulama Boyutu):
                </label>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setRubricScore(1)}
                    className={`p-3 rounded-xl border text-center transition-all ${rubricScore === 1 ? 'bg-amber-600 text-white border-amber-600' : 'bg-slate-50 text-slate-700'}`}
                  >
                    1 — Başlangıç
                  </button>
                  <button
                    type="button"
                    onClick={() => setRubricScore(2)}
                    className={`p-3 rounded-xl border text-center transition-all ${rubricScore === 2 ? 'bg-amber-600 text-white border-amber-600' : 'bg-slate-50 text-slate-700'}`}
                  >
                    2 — Gelişiyor
                  </button>
                  <button
                    type="button"
                    onClick={() => setRubricScore(3)}
                    className={`p-3 rounded-xl border text-center transition-all ${rubricScore === 3 ? 'bg-amber-600 text-white border-amber-600' : 'bg-slate-50 text-slate-700'}`}
                  >
                    3 — Yeterli
                  </button>
                  <button
                    type="button"
                    onClick={() => setRubricScore(4)}
                    className={`p-3 rounded-xl border text-center transition-all ${rubricScore === 4 ? 'bg-emerald-800 text-white border-emerald-800 shadow-sm' : 'bg-slate-50 text-slate-700'}`}
                  >
                    4 — İleri (Tam Puan)
                  </button>
                </div>
              </div>

              {/* Öğretmen Geri Bildirimi */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-800">
                  Öğrenciye Geri Bildirim Notunuz:
                </label>
                <textarea
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  rows={3}
                  className="w-full p-3 border border-slate-300 rounded-xl text-xs text-slate-800 outline-none focus:ring-2 focus:ring-amber-600"
                />
              </div>

              {/* Günler Arası Aktarım Seçeneği */}
              <div className="flex items-center gap-3 bg-amber-50 p-3 rounded-xl border border-amber-200 text-xs">
                <input
                  type="checkbox"
                  id="transferCheck"
                  checked={isTransferred}
                  onChange={(e) => setIsTransferred(e.target.checked)}
                  className="w-4 h-4 text-amber-600 rounded cursor-pointer"
                />
                <label htmlFor="transferCheck" className="font-bold text-amber-950 cursor-pointer">
                  Bu soruyu onaylayarak öğrencinin yarınki araştırmasına devret!
                </label>
              </div>

              <button
                type="button"
                onClick={handleSaveEvaluation}
                className="w-full py-3 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2"
              >
                <Award className="w-4 h-4" />
                <span>Değerlendirmeyi Kaydet ve Öğrenciye Gönder</span>
              </button>

              {savedSuccess && (
                <div className="p-3 bg-emerald-100 text-emerald-900 text-xs font-bold rounded-xl text-center">
                  ✅ Değerlendirme başarıyla kaydedildi! Soru yarınki araştırmaya aktarıldı.
                </div>
              )}
            </div>
          )}

        </div>
      )}

      {/* Tab 2: Hybrid Assessment Comparison */}
      {activeTab === 'HYBRID' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

          {/* System Auto Checks ("Yaptı Mı?") */}
          <div className="nature-card p-6 space-y-4 border-t-4 border-t-sky-600">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Activity className="w-5 h-5 text-sky-600" />
                <span>Sistem Otomatik Kontrolü ("Yaptı mı?")</span>
              </h3>
              <span className="text-[10px] font-bold bg-sky-100 text-sky-800 px-2 py-0.5 rounded">
                Nicel Veri
              </span>
            </div>

            <ul className="space-y-3 text-xs">
              <li className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border">
                <span>Gözlem Kaydı Oluşturuldu Mu?</span>
                <span className="font-bold text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> Evet ({observations.length} Adet)
                </span>
              </li>
              <li className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border">
                <span>Sayısal Ölçüm Verisi Girildi Mi?</span>
                <span className="font-bold text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> Evet ({measurements.length} Ölçüm)
                </span>
              </li>
              <li className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border">
                <span>Araştırma Sorusu Türetildi Mi?</span>
                <span className="font-bold text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> Evet ({questions.length} Soru)
                </span>
              </li>
              <li className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border">
                <span>Harita Konum Pini Eklendi Mi?</span>
                <span className="font-bold text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> Evet
                </span>
              </li>
            </ul>
          </div>

          {/* Teacher Quality Rubrics ("Nasıl Yaptı?") */}
          <div className="nature-card p-6 space-y-4 border-t-4 border-t-amber-600">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-600" />
                <span>Öğretmen Rubrik Değerlendirmesi ("Nasıl yaptı?")</span>
              </h3>
              <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded">
                Nitel Rubrik
              </span>
            </div>

            <ul className="space-y-3 text-xs">
              <li className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border">
                <span>Bilimsel Sorgulama Nitelik Düzeyi</span>
                <span className="font-bold text-emerald-800 bg-emerald-100 px-2 py-1 rounded">
                  4 / 4 (İleri Düzey)
                </span>
              </li>
              <li className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border">
                <span>Ölçme ve Veri Toplama Yöntemi Kalitesi</span>
                <span className="font-bold text-emerald-800 bg-emerald-100 px-2 py-1 rounded">
                  3.5 / 4 (Yeterli)
                </span>
              </li>
              <li className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border">
                <span>Yansıtma ve Yeni Soru Üretme Becerisi</span>
                <span className="font-bold text-emerald-800 bg-emerald-100 px-2 py-1 rounded">
                  4 / 4 (İleri Düzey)
                </span>
              </li>
            </ul>
          </div>

        </div>
      )}

      {/* Tab 3: Radar Chart */}
      {activeTab === 'RADAR' && (
        <div className="nature-card p-6 space-y-4">
          <div className="flex items-center justify-between border-b pb-3">
            <h2 className="font-bold text-base text-slate-900 flex items-center gap-2">
              <BarChart2 className="w-5 h-5 text-emerald-700" />
              <span>Ada • 9 Öğrenme Boyutu Profili</span>
            </h2>
          </div>

          <div className="h-72 w-full max-w-lg mx-auto">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="80%" data={RADAR_DATA}>
                <PolarGrid stroke="#cbd5e1" />
                <PolarAngleAxis dataKey="dimension" tick={{ fill: '#334155', fontSize: 11, fontWeight: 'bold' }} />
                <PolarRadiusAxis angle={30} domain={[0, 4]} tick={{ fontSize: 9 }} />
                <Radar name="Ada" dataKey="score" stroke="#047857" fill="#10b981" fillOpacity={0.5} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

    </div>
  );
};
