import React, { useEffect, useState } from 'react';
import { DemoGuide } from '../common/DemoGuide';
import { Award, Users, Save, Printer } from 'lucide-react';
import { useScience } from '../../context/ScienceContext';

export const RubricEvaluationForm: React.FC = () => {
  const { saveRubricScore, rubricScores } = useScience();

  const [students, setStudents] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [dimensions, setDimensions] = useState<any[]>([]);
  const [loadError, setLoadError] = useState('');
  const [studentId, setStudentId] = useState<string>('');
  const [activityId, setActivityId] = useState<string>('');
  const [dimensionId, setDimensionId] = useState<string>('');
  const [score, setScore] = useState<number>(4);
  const [feedback, setFeedback] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => { Promise.all([fetch('/api/research/participants',{credentials:'include'}),fetch('/api/activities/catalog',{credentials:'include'}),fetch('/api/research/dimensions',{credentials:'include'})]).then(async ([s,a,d])=>{if(!s.ok||!a.ok||!d.ok)throw new Error('Katılımcı, etkinlik veya rubrik boyutları yüklenemedi.');const [sd,ad,dd]=await Promise.all([s.json(),a.json(),d.json()]);setStudents(sd.students||[]);setActivities(ad.activities||[]);setDimensions(dd.dimensions||[]);}).catch(e=>setLoadError(e.message)); }, []);

  const rubricDescriptors: Record<number, string> = {
    1: 'Başlangıç: Yönlendirme ve destek ile temel gözlem/ölçümleri fark eder ve yapar.',
    2: 'Gelişiyor: Temel adımları bağımsız uygular ancak veri yorumlamada kısmen rehberlik ister.',
    3: 'Yeterli: Bilimsel süreçleri eksiksiz uygular, verileri doğru kaydeder ve açıklar.',
    4: 'İleri: Derinlemesine sorgular, değişkenler arası ilişkiyi kurar ve yeni araştırma soruları üretir.'
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !studentId || !activityId || !dimensionId) return;

    setIsSubmitting(true);
    const ok = await saveRubricScore(studentId, activityId, dimensionId, score, feedback);
    setIsSubmitting(false);

    if (ok) {
      setSuccessMessage('🌟 Etkinlik performans rubriği başarıyla kaydedildi!');
      setFeedback('');
      setTimeout(() => setSuccessMessage(null), 4000);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 print:max-w-none print:w-full print:p-0">
      <DemoGuide />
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
              <option value="">Öğrenci seçin</option>
              {students.map(s => (
                <option key={s.id} value={s.id}>{s.participant_code||'Kod tanımlanmamış'} ({s.grade_level}. Sınıf)</option>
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
              <option value="">Etkinlik seçin</option>
              {activities.map(a => (
                <option key={a.id} value={a.id}>{a.code} - {a.name}</option>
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
            <option value="">Boyut seçin</option>
            {dimensions.map(dim => (
              <option key={dim.id} value={dim.id}>
                {dim.code} • {dim.name} — {dim.description}
              </option>
            ))}
          </select>
          {loadError&&<p role="alert" className="text-red-700">{loadError}</p>}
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
            disabled={isSubmitting}
            className={`px-6 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer ${
              isSubmitting ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          >
            <Save className="w-4 h-4" />
            <span>{isSubmitting ? 'Kaydediliyor...' : 'Rubrik Puanını Kaydet'}</span>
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
            const dim = dimensions.find(d => d.id === rs.dimension_id);
            const participant = students.find(s => s.id === rs.student_id);
            return (
              <div key={rs.id} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1 text-xs">
                <div className="flex items-center justify-between font-bold">
                  <span className="text-emerald-900">Katılımcı: {participant?.participant_code||'—'} • Boyut: {dim?.name || '—'}</span>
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
