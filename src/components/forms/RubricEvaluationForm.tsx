import React, { useState } from 'react';
import { Award, Users, Save, Printer } from 'lucide-react';
import { useScience } from '../../context/ScienceContext';
import { MOCK_STUDENTS, MOCK_ACTIVITIES, MOCK_LEARNING_DIMENSIONS } from '../../services/mockDataService';

export const RubricEvaluationForm: React.FC = () => {
  const { saveRubricScore, rubricScores } = useScience();

  const [studentId, setStudentId] = useState<string>(MOCK_STUDENTS[0].id);
  const [activityId, setActivityId] = useState<string>(MOCK_ACTIVITIES[0].id);
  const [dimensionId, setDimensionId] = useState<string>(MOCK_LEARNING_DIMENSIONS[0].id);
  const [score, setScore] = useState<number>(4);
  const [feedback, setFeedback] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const rubricDescriptors: Record<number, string> = {
    1: 'Başlangıç: Yönlendirme ve destek ile temel gözlem/ölçümleri fark eder ve yapar.',
    2: 'Gelişiyor: Temel adımları bağımsız uygular ancak veri yorumlamada kısmen rehberlik ister.',
    3: 'Yeterli: Bilimsel süreçleri eksiksiz uygular, verileri doğru kaydeder ve açıklar.',
    4: 'İleri: Derinlemesine sorgular, değişkenler arası ilişkiyi kurar ve yeni araştırma soruları üretir.'
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveRubricScore(studentId, activityId, dimensionId, score, feedback);
    setSuccessMessage('🌟 Etkinlik performans rubriği başarıyla kaydedildi!');
    setFeedback('');
    setTimeout(() => setSuccessMessage(null), 4000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 print:max-w-none print:w-full print:p-0">
      {/* Header & Print Toolbar */}
      <div className="flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
            <Award className="w-6 h-6 text-emerald-700" />
            <span>🌟 Etkinlik Performans Değerlendirme Rubriği</span>
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            9 öğrenme boyutuna göre 1–4 dereceli puanlama ve gözlenebilir davranış rubriği.
          </p>
        </div>

        <button
          onClick={handlePrint}
          className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>🖨️ Formu Yazdır / PDF</span>
        </button>
      </div>

      {successMessage && (
        <div className="p-4 bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold rounded-xl text-center shadow-xs">
          {successMessage}
        </div>
      )}

      {/* Form Container */}
      <form onSubmit={handleSubmit} className="nature-card p-6 sm:p-8 space-y-6 bg-white border border-emerald-200 rounded-2xl shadow-md print:shadow-none print:border-none">
        <div className="border-b pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded uppercase">
              TÜBİTAK 4004 Performans Değerlendirmesi
            </span>
            <h2 className="text-lg font-bold text-slate-900 mt-1">9 Öğrenme Boyutu Rubrik Puanlama</h2>
          </div>
        </div>

        {/* Student and Activity Selection */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="space-y-1">
            <label className="font-semibold text-slate-700 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-emerald-700" /> Öğrenci Seçimi:
            </label>
            <select
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-emerald-600 bg-white font-bold"
            >
              {MOCK_STUDENTS.map(s => (
                <option key={s.id} value={s.id}>{s.display_name} ({s.grade_level}. Sınıf)</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="font-semibold text-slate-700">Etkinlik:</label>
            <select
              value={activityId}
              onChange={(e) => setActivityId(e.target.value)}
              className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-emerald-600 bg-white"
            >
              {MOCK_ACTIVITIES.map(a => (
                <option key={a.id} value={a.id}>{a.code} - {a.name.substring(0, 30)}...</option>
              ))}
            </select>
          </div>
        </div>

        {/* Learning Dimension Selection */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-900">
            Değerlendirilecek Öğrenme Boyutu:
          </label>
          <select
            value={dimensionId}
            onChange={(e) => setDimensionId(e.target.value)}
            className="w-full p-3 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 outline-none focus:ring-2 focus:ring-emerald-600 bg-white"
          >
            {MOCK_LEARNING_DIMENSIONS.map(dim => (
              <option key={dim.id} value={dim.id}>
                {dim.code} • {dim.name} — {dim.description}
              </option>
            ))}
          </select>
        </div>

        {/* Score Selection (1-4) with Observable Descriptors */}
        <div className="space-y-3">
          <label className="block text-xs font-bold text-slate-900">
            Rubrik Puanı ve Gözlenebilir Davranış Düzeyi (1–4):
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-bold">
            {[1, 2, 3, 4].map(lvl => (
              <button
                type="button"
                key={lvl}
                onClick={() => setScore(lvl)}
                className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                  score === lvl
                    ? 'bg-emerald-800 text-white border-emerald-900 shadow-sm'
                    : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200'
                }`}
              >
                {lvl} - {lvl === 1 ? 'Başlangıç' : lvl === 2 ? 'Gelişiyor' : lvl === 3 ? 'Yeterli' : 'İleri'}
              </button>
            ))}
          </div>

          <div className="bg-emerald-50 p-3.5 rounded-xl border border-emerald-200 text-xs text-emerald-900 font-medium">
            <strong>Gözlenebilir Davranış Açıklaması:</strong> {rubricDescriptors[score]}
          </div>
        </div>

        {/* Teacher Feedback */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-900">
            Öğretmen Geri Bildirimi ve Değerlendirme Notu:
          </label>
          <textarea
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            rows={3}
            placeholder="Seçilen öğrenme boyutunda öğrencinin gösterdiği performans hakkında özel geribildirim..."
            className="w-full p-3 border border-slate-300 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-emerald-600 outline-none"
          />
        </div>

        <div className="flex justify-end pt-4">
          <button
            type="submit"
            className="px-6 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Rubrik Puanını Kaydet</span>
          </button>
        </div>
      </form>

      {/* Existing Rubric Scores History */}
      <div className="nature-card p-6 space-y-4 print:hidden">
        <h3 className="font-bold text-sm text-slate-900 border-b pb-2">
          🌟 Kayıtlı Rubrik Değerlendirmeleri ({rubricScores.length})
        </h3>
        <div className="space-y-3">
          {rubricScores.map(rs => {
            const dim = MOCK_LEARNING_DIMENSIONS.find(d => d.id === rs.dimension_id);
            return (
              <div key={rs.id} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1 text-xs">
                <div className="flex items-center justify-between font-bold">
                  <span className="text-emerald-900">Öğrenci: {rs.student_id} • Boyut: {dim?.name || rs.dimension_id}</span>
                  <span className="bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded">Puan: {rs.score} / 4</span>
                </div>
                {rs.feedback && <p className="text-slate-700 italic">"{rs.feedback}"</p>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
