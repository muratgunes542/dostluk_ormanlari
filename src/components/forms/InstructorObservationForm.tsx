import React, { useEffect, useState } from 'react';
import { DemoGuide } from '../common/DemoGuide';
import { ClipboardCheck, Users, Save, Printer, Award } from 'lucide-react';
import { useScience } from '../../context/ScienceContext';

export const InstructorObservationForm: React.FC = () => {
  const { addInstructorObservation, instructorObservations } = useScience();

  const [students, setStudents] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [loadError, setLoadError] = useState('');
  const [studentId, setStudentId] = useState<string>('');
  const [activityId, setActivityId] = useState<string>('');
  const [dayNumber, setDayNumber] = useState<number>(1);
  const [participationScore, setParticipationScore] = useState<number>(4);
  const [observationNotes, setObservationNotes] = useState<string>('');
  const [selectedFlags, setSelectedFlags] = useState<string[]>(['Aktif Katılım']);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => { Promise.all([fetch('/api/research/participants',{credentials:'include'}),fetch('/api/activities/catalog',{credentials:'include'})]).then(async ([s,a])=>{if(!s.ok||!a.ok)throw new Error('Katılımcı veya etkinlik listesi yüklenemedi.');const [sd,ad]=await Promise.all([s.json(),a.json()]);setStudents(sd.students||[]);setActivities(ad.activities||[]);}).catch(e=>setLoadError(e.message)); }, []);

  const availableFlags = [
    'Aktif Katılım',
    'Ölçüm Başarısı',
    'Grup İş Birliği',
    'Doğa Etiğine Uygunluk',
    'Rehberlik Desteği Gerekli',
    'Derinlemesine Sorgulama'
  ];

  const toggleFlag = (flag: string) => {
    if (selectedFlags.includes(flag)) {
      setSelectedFlags(selectedFlags.filter(f => f !== flag));
    } else {
      setSelectedFlags([...selectedFlags, flag]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!observationNotes.trim() || !studentId || !activityId || isSubmitting) return;

    setIsSubmitting(true);
    const ok = await addInstructorObservation(
      studentId,
      activityId,
      dayNumber,
      participationScore,
      observationNotes,
      selectedFlags
    );
    setIsSubmitting(false);

    if (ok) {
      setSuccessMessage('📋 Eğitmen gözlem formu ve pedagojik değerlendirme kaydedildi!');
      setObservationNotes('');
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
            <ClipboardCheck className="w-6 h-6 text-amber-600" />
            <span>📋 Eğitmen Gözlem Formu</span>
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Öğrenci bazlı saha katılımı, iş birliği ve pedagojik rehberlik gözlem kayıtları.
          </p>
        </div>

        <button
          onClick={handlePrint}
          className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-2 cursor-pointer"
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
      <form onSubmit={handleSubmit} className="nature-card p-6 sm:p-8 space-y-6 bg-white border border-amber-200 rounded-2xl shadow-md print:shadow-none print:border-none">
        <div className="border-b pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded uppercase">
              TÜBİTAK 4004 Eğitmen Değerlendirme Aracı
            </span>
            <h2 className="text-lg font-bold text-slate-900 mt-1">Öğrenci Gözlem ve Pedagojik Takip Formu</h2>
          </div>
        </div>

        {/* Student, Activity, Day Selection */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="space-y-1">
            <label className="font-semibold text-slate-700 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-amber-700" /> Öğrenci Seçimi:
            </label>
            <select
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-amber-600 bg-white font-bold"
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
              className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-amber-600 bg-white"
            >
              <option value="">Etkinlik seçin</option>
              {activities.map(a => (
                <option key={a.id} value={a.id}>{a.code} - {a.name.substring(0, 25)}...</option>
              ))}
            </select>
          </div>

          {loadError&&<p role="alert" className="text-red-700">{loadError}</p>}

          <div className="space-y-1">
            <label className="font-semibold text-slate-700">Etkinlik Günü (1–5):</label>
            <select
              value={dayNumber}
              onChange={(e) => setDayNumber(parseInt(e.target.value))}
              className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-amber-600 bg-white font-bold text-amber-900"
            >
              <option value={1}>1. Gün - Benim Ağacım</option>
              <option value={2}>2. Gün - 1 m²'de Yaşam</option>
              <option value={3}>3. Gün - Toprağın Hafızası</option>
              <option value={4}>4. Gün - Suyun Yolculuğu</option>
              <option value={5}>5. Gün - Işığın İzinde</option>
            </select>
          </div>
        </div>

        {/* Participation Score (1-4) */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-600" />
            <span>Saha Katılım ve Performans Derecesi (1–4 Ölçek):</span>
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-bold">
            {[
              { score: 1, label: '1 - Başlangıç' },
              { score: 2, label: '2 - Gelişiyor' },
              { score: 3, label: '3 - Yeterli' },
              { score: 4, label: '4 - İleri' }
            ].map(item => (
              <button
                type="button"
                key={item.score}
                onClick={() => setParticipationScore(item.score)}
                className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                  participationScore === item.score
                    ? 'bg-amber-600 text-white border-amber-700 shadow-sm'
                    : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Observation Notes */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-900">
            Eğitmen Gözlem Notları ve Pedagojik Açıklamalar:
          </label>
          <textarea
            value={observationNotes}
            onChange={(e) => setObservationNotes(e.target.value)}
            rows={3}
            placeholder="Öğrencinin saha çalışmaları sırasındaki tutumu, merak düzeyi ve grup içi iletişimi hakkında gözlemleriniz..."
            className="w-full p-3 border border-slate-300 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-amber-600 outline-none"
            required
          />
        </div>

        {/* Pedagogical Flags */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-900">
            Pedagojik Etiketler ve Sinyaller:
          </label>
          <div className="flex flex-wrap gap-2">
            {availableFlags.map(flag => (
              <button
                type="button"
                key={flag}
                onClick={() => toggleFlag(flag)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  selectedFlags.includes(flag)
                    ? 'bg-emerald-800 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {selectedFlags.includes(flag) ? `✓ ${flag}` : `+ ${flag}`}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end pt-4">
          <button
            type="submit"
            disabled={isSubmitting}
            className={`px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer ${
              isSubmitting ? 'opacity-50 cursor-not-allowed' : ''
            }`}
          >
            <Save className="w-4 h-4" />
            <span>{isSubmitting ? 'Kaydediliyor...' : 'Eğitmen Gözlemini Kaydet'}</span>
          </button>
        </div>
      </form>

      {/* Submitted Observations History */}
      <div className="nature-card p-6 space-y-4 print:hidden">
        <h3 className="font-bold text-sm text-slate-900 border-b pb-2">
          📋 Kayıtlı Eğitmen Gözlemleri ({instructorObservations.length})
        </h3>
        <div className="space-y-3">
          {instructorObservations.map(io => (
            <div key={io.id} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div className="flex items-center justify-between font-bold">
                <span className="text-amber-900">Öğrenci Kodu: {io.student_id} • {io.day_number}. Gün</span>
                <span className="bg-amber-100 text-amber-900 px-2 py-0.5 rounded">Katılım Puanı: {io.participation_score} / 4</span>
              </div>
              <p className="text-slate-800">{io.observation_notes}</p>
              <div className="flex flex-wrap gap-1 pt-1">
                {io.pedagogical_flags.map((f, idx) => (
                  <span key={idx} className="bg-emerald-100 text-emerald-800 text-[10px] px-2 py-0.5 rounded font-semibold">
                    {f}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
