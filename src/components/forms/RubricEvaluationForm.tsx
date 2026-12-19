import React, { useEffect, useState } from 'react';
import { DemoGuide } from '../common/DemoGuide';
import { Award, Users, Save, Printer, History, CheckCircle2, AlertCircle } from 'lucide-react';
import { useScience } from '../../context/ScienceContext';

export const RubricEvaluationForm: React.FC = () => {
  const { saveBulkRubricScores, rubricScores } = useScience();

  const [students, setStudents] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [dimensions, setDimensions] = useState<any[]>([]);
  const [loadError, setLoadError] = useState('');
  const [studentId, setStudentId] = useState<string>('');
  const [activityId, setActivityId] = useState<string>('');

  // Form draft scores: initially empty (no default 3)
  const [scores, setScores] = useState<Record<string, number>>({});
  const [feedbacks, setFeedbacks] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/research/participants', { credentials: 'include' }),
      fetch('/api/activities/catalog', { credentials: 'include' }),
      fetch('/api/research/dimensions', { credentials: 'include' })
    ]).then(async ([s, a, d]) => {
      if (!s.ok || !a.ok || !d.ok) throw new Error('PHP Backend sunucusuna ulaşılamadı. PHP servisinin çalıştığını kontrol edin.');
      const [sd, ad, dd] = await Promise.all([s.json(), a.json(), d.json()]);
      setStudents(sd.students || []);
      setActivities(ad.activities || []);
      setDimensions(dd.dimensions || []);
      // Do not preset default scores to 3. Leave scores empty so teacher must explicitly select.
    }).catch(e => setLoadError(`Bağlantı Hatası: ${e.message}`));
  }, []);

  const rubricLabels: Record<number, { title: string; desc: string }> = {
    1: { title: 'Başlangıç', desc: 'Temel gözlem/ölçümleri rehberlikle fark eder ve yapar.' },
    2: { title: 'Gelişiyor', desc: 'Adımları bağımsız uygular ancak yorumlamada kısmen rehberlik ister.' },
    3: { title: 'Yeterli', desc: 'Bilimsel süreçleri eksiksiz uygular, verileri kaydeder ve açıklar.' },
    4: { title: 'İleri', desc: 'Derinlemesine sorgular, ilişki kurar ve yeni araştırma soruları üretir.' }
  };

  const handleScoreChange = (dimId: string, val: number) => {
    setScores(prev => ({ ...prev, [dimId]: val }));
  };

  const handleFeedbackChange = (dimId: string, val: string) => {
    setFeedbacks(prev => ({ ...prev, [dimId]: val }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage(null);
    setErrorMessage(null);

    if (!studentId || !activityId) {
      setErrorMessage('Lütfen öğrenci ve etkinlik seçiniz.');
      return;
    }

    // Check that all dimensions have explicit scores (1-4)
    const missingDimensions = dimensions.filter(dim => scores[dim.id] === undefined || scores[dim.id] === null);
    if (missingDimensions.length > 0) {
      setErrorMessage(`Eksik Değerlendirme: Lütfen tüm ${dimensions.length} öğrenme boyutu için 1–4 arasında puan seçiniz. (${missingDimensions.length} boyut eksik)`);
      return;
    }

    if (isSubmitting) return;

    setIsSubmitting(true);
    const batchSubmissionKey = `batch-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    const scoresPayload = dimensions.map(dim => ({
      dimensionId: dim.id,
      score: scores[dim.id],
      feedback: feedbacks[dim.id] || ''
    }));

    try {
      const ok = await saveBulkRubricScores(studentId, activityId, scoresPayload, batchSubmissionKey);
      if (ok) {
        setSuccessMessage('🌟 Tüm öğrenme boyutu rubrik puanları append-only olarak başarıyla kaydedildi!');
        // Reset form draft scores for next evaluation
        setScores({});
        setFeedbacks({});
        setTimeout(() => setSuccessMessage(null), 5000);
      } else {
        setErrorMessage('Rubrik puanları kaydedilemedi. Lütfen tekrar deneyin.');
      }
    } catch (err: any) {
      if (err.message && err.message.includes('409')) {
        setErrorMessage('Idempotency Çakışması (HTTP 409): Bu gönderim anahtarı ile daha önce farklı içerikte kayıt yapılmış.');
      } else {
        setErrorMessage(`Hata: ${err.message || 'Bilinmeyen hata'}`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Past evaluations for selected student and activity (separated from active draft)
  const currentPastEvaluations = rubricScores.filter(
    r => (!studentId || r.student_id === studentId) && (!activityId || r.activity_id === activityId)
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6 print:max-w-none print:w-full print:p-0">
      <DemoGuide />
      {/* Header & Print Toolbar */}
      <div className="flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
            <Award className="w-6 h-6 text-emerald-700" />
            <span>🌟 Etkinlik Performans Değerlendirme Rubriği (Append-Only)</span>
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Öğrenme boyutları için 1–4 Likert ölçekli yeni değerlendirme girişi (Geçmiş kayıtlar korunur).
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
        <div className="p-4 bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold rounded-xl text-center shadow-xs flex items-center justify-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          <span>{successMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 bg-red-100 border border-red-300 text-red-900 text-xs font-bold rounded-xl text-center shadow-xs flex items-center justify-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-700" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Form Container */}
      <form onSubmit={handleSubmit} className="nature-card p-6 sm:p-8 space-y-6 bg-white border border-emerald-200 rounded-2xl shadow-md print:shadow-none print:border-none">
        <div className="border-b pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded uppercase">
              TÜBİTAK 4004 Append-Only Rubrik Değerlendirmesi
            </span>
            <h2 className="text-lg font-bold text-slate-900 mt-1">Öğrenme Boyutları Yeni Değerlendirme Formu</h2>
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
              required
              className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-emerald-600 bg-white font-bold"
            >
              <option value="">Öğrenci seçin</option>
              {students.map(s => (
                <option key={s.id} value={s.id}>{s.participant_code || 'Kod tanımlanmamış'} ({s.grade_level}. Sınıf)</option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="font-semibold text-slate-700">Etkinlik:</label>
            <select
              value={activityId}
              onChange={(e) => setActivityId(e.target.value)}
              required
              className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-emerald-600 bg-white"
            >
              <option value="">Etkinlik seçin</option>
              {activities.map(a => (
                <option key={a.id} value={a.id}>{a.code} - {a.name}</option>
              ))}
            </select>
          </div>
        </div>

        {loadError && <p role="alert" className="text-red-700 text-xs">{loadError}</p>}

        {/* Vertical List of All Learning Dimensions (Explicit rating required, no default 3) */}
        <div className="space-y-6 pt-2">
          {dimensions.map((dim, idx) => {
            const currentScore = scores[dim.id];
            const isEvaluated = currentScore !== undefined && currentScore !== null;
            return (
              <div
                key={dim.id}
                className={`p-4 rounded-xl border transition-all ${
                  isEvaluated
                    ? 'border-emerald-300 bg-emerald-50/40'
                    : 'border-amber-200 bg-amber-50/30'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-slate-900">
                      {idx + 1}. [{dim.code}] {dim.name}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isEvaluated ? 'bg-emerald-200 text-emerald-900' : 'bg-amber-200 text-amber-900'}`}>
                      {isEvaluated ? `Puan: ${currentScore}` : '⚠️ Değerlendirilmedi'}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-600">{dim.description}</span>
                </div>

                {/* Likert 1-4 buttons */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-bold mt-2">
                  {[1, 2, 3, 4].map(lvl => (
                    <button
                      type="button"
                      key={lvl}
                      onClick={() => handleScoreChange(dim.id, lvl)}
                      className={`p-2 rounded-lg border text-center transition-all cursor-pointer ${
                        currentScore === lvl
                          ? 'bg-emerald-800 text-white border-emerald-900 shadow-xs ring-2 ring-emerald-600'
                          : 'bg-white text-slate-700 hover:bg-slate-100 border-slate-300'
                      }`}
                    >
                      {lvl} — {rubricLabels[lvl].title}
                    </button>
                  ))}
                </div>

                {isEvaluated && (
                  <p className="text-[11px] text-emerald-900 font-medium bg-emerald-100/70 p-2 rounded-lg border border-emerald-200 mt-2">
                    <strong>Seviye Açıklaması:</strong> {rubricLabels[currentScore].desc}
                  </p>
                )}

                {/* Dimension Feedback */}
                <div className="mt-3">
                  <input
                    type="text"
                    placeholder={`${dim.name} için kısa geri bildirim veya not (isteğe bağlı)...`}
                    value={feedbacks[dim.id] || ''}
                    onChange={(e) => handleFeedbackChange(dim.id, e.target.value)}
                    className="w-full p-2 border border-slate-300 rounded-lg text-xs bg-white outline-none focus:ring-1 focus:ring-emerald-600"
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Single Bulk Save Button */}
        <div className="flex items-center justify-between pt-4 border-t">
          <span className="text-xs font-bold text-slate-600">
            Tamamlanan Boyutlar: {Object.keys(scores).length} / {dimensions.length}
          </span>
          <button
            type="submit"
            disabled={isSubmitting || !studentId || !activityId || Object.keys(scores).length < dimensions.length}
            className={`px-6 py-3 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer ${
              isSubmitting || !studentId || !activityId || Object.keys(scores).length < dimensions.length ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          >
            <Save className="w-4 h-4" />
            <span>{isSubmitting ? 'Kaydediliyor...' : 'YENİ DEĞERLENDİRMEYİ KAYDET (APPEND-ONLY)'}</span>
          </button>
        </div>
      </form>

      {/* Separate History Section (Geçmiş Değerlendirmeler) */}
      <div className="nature-card p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
        <div className="flex items-center gap-2 border-b pb-3">
          <History className="w-5 h-5 text-emerald-700" />
          <h3 className="text-sm font-bold text-slate-900">Değerlendirme Geçmişi (Append-Only Log)</h3>
        </div>

        {currentPastEvaluations.length === 0 ? (
          <p className="text-xs text-slate-500 italic py-2">Seçilen öğrenci ve etkinlik için henüz geçmiş değerlendirme bulunmuyor.</p>
        ) : (
          <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
            {currentPastEvaluations.map((rev, i) => {
              const dimObj = dimensions.find(d => d.id === rev.dimension_id);
              return (
                <div key={rev.id || i} className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-bold text-slate-800">
                      Boyut: {dimObj ? `[${dimObj.code}] ${dimObj.name}` : rev.dimension_id}
                    </span>
                    <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold uppercase text-[10px]">
                      Kaynak: {rev.source || 'LEGACY'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      Puan: {rev.score} — {rubricLabels[rev.score]?.title || ''}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Tarih: {rev.evaluated_at || rev.created_at || 'Bilinmiyor'}
                    </span>
                  </div>
                  {rev.feedback && (
                    <p className="text-slate-700 bg-white p-2 rounded border border-slate-200 mt-1">
                      <strong>Geri Bildirim:</strong> {rev.feedback}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
