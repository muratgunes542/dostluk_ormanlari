import React, { useEffect, useState } from 'react';
import { DemoGuide } from '../common/DemoGuide';
import { BookOpen, Sparkles, HelpCircle, Save, Printer } from 'lucide-react';
import { useScience } from '../../context/ScienceContext';

export const StudentReflectionForm: React.FC = () => {
  const { addReflection, reflections } = useScience();
  const [activities, setActivities] = useState<any[]>([]);
  const [activityId, setActivityId] = useState<string>('');
  const [activityError, setActivityError] = useState('');
  const [learned, setLearned] = useState<string>('');
  const [uncertain, setUncertain] = useState<string>('');
  const [newQuestion, setNewQuestion] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => { fetch('/api/activities/catalog', { credentials: 'include' }).then(async r => { const data=await r.json(); if(!r.ok) throw new Error(data.error||'Etkinlikler yüklenemedi.'); setActivities(data.activities||[]); }).catch(e=>setActivityError(e.message)); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!learned.trim() || !activityId || isSubmitting) return;

    setIsSubmitting(true);
    const ok = await addReflection(learned, uncertain, newQuestion, activityId);
    setIsSubmitting(false);

    if (ok) {
      setSuccessMessage('✨ Günlük yansıtmanız ve yeni araştırma sorunuz başarıyla kaydedildi!');
      setLearned('');
      setUncertain('');
      setNewQuestion('');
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
            <BookOpen className="w-6 h-6 text-emerald-700" />
            <span>📝 Öğrenci Günlük Yansıtma Formu</span>
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Bugünkü doğa araştırmanda ne öğrendin, neyden emin değilsin ve yarının sorusu nedir?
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
              TÜBİTAK 4004 Araştırma Günlüğü
            </span>
            <h2 className="text-lg font-bold text-slate-900 mt-1">Günlük Yansıtma ve Öğrenme Günlüğü</h2>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-700">Etkinlik Seçimi:</span>
            <select
              required
              value={activityId}
              onChange={(e) => setActivityId(e.target.value)}
              className="bg-slate-50 text-xs font-bold text-slate-800 px-3 py-1.5 rounded-lg border border-slate-300 outline-none cursor-pointer"
            >
              <option value="">Etkinlik seçin</option>
              {activities.map(a => (
                <option key={a.id} value={a.id}>{a.code} - {a.name}</option>
              ))}
            </select>
            {activityError&&<span role="alert" className="text-red-700">{activityError}</span>}
          </div>
        </div>

        {/* Question 1: Learned */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-emerald-700" />
            <span>1. Bugün Ne Öğrendim? (Kanıtın Nedir?)</span>
          </label>
          <textarea
            value={learned}
            onChange={(e) => setLearned(e.target.value)}
            rows={3}
            placeholder="Bugünkü gözlem ve ölçümlerinden elde ettiğin ana sonucu ve kanıtı açıkla..."
            className="w-full p-3 border border-slate-300 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-emerald-600 outline-none"
            required
          />
        </div>

        {/* Question 2: Uncertain */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-amber-600" />
            <span>2. Neyden Emin Değilim? (Merak Edilen Noktalar)</span>
          </label>
          <textarea
            value={uncertain}
            onChange={(e) => setUncertain(e.target.value)}
            rows={3}
            placeholder="Aklına takılan, henüz tam çözemediğin veya ek araştırma gerektiren konuları yaz..."
            className="w-full p-3 border border-slate-300 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-emerald-600 outline-none"
          />
        </div>

        {/* Question 3: New Question (Transfer Pipeline) */}
        <div className="space-y-2 bg-amber-50/70 p-4 rounded-xl border border-amber-300">
          <label className="block text-xs font-black text-amber-950 uppercase tracking-wide flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-amber-700" />
            <span>3. Bu Araştırmadan Doğan YENİ Sorum (Yarının Araştırmasına Aktarılacak)</span>
          </label>
          <textarea
            value={newQuestion}
            onChange={(e) => setNewQuestion(e.target.value)}
            rows={3}
            placeholder="Elde ettiğin sonuçtan yola çıkarak bir sonraki gün araştırmak istediğin yeni bilimsel soruyu yaz..."
            className="w-full p-3 border-2 border-amber-400 rounded-xl text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-amber-600 outline-none bg-white"
          />
          <p className="text-[11px] text-amber-900 italic">
            * Bu soru öğretmen onayından geçerek bir sonraki günün araştırma halkasına otomatik olarak devredilir.
          </p>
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
            <span>{isSubmitting ? 'Kaydediliyor...' : 'Günlük Yansıtmayı Kaydet'}</span>
          </button>
        </div>
      </form>

      {/* Submitted Reflections List */}
      <div className="nature-card p-6 space-y-4 print:hidden">
        <h3 className="font-bold text-sm text-slate-900 border-b pb-2">
          📚 Kayıtlı Günlük Yansıtma Geçmişi ({reflections.length})
        </h3>
        <div className="space-y-3">
          {reflections.map(r => (
            <div key={r.id} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div className="flex items-center justify-between text-[10px] text-slate-500 font-bold">
                <span>Tarih: {new Date(r.created_at).toLocaleDateString('tr-TR')}</span>
                <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">Etkinlik ID: {r.activity_id}</span>
              </div>
              <div>
                <strong className="text-emerald-900 block">Öğrenilen:</strong>
                <p className="text-slate-800">{r.learned}</p>
              </div>
              {r.uncertain && (
                <div>
                  <strong className="text-amber-900 block">Emin Olunmayan:</strong>
                  <p className="text-slate-700">{r.uncertain}</p>
                </div>
              )}
              {r.new_question && (
                <div className="bg-amber-50 p-2.5 rounded-lg border border-amber-200">
                  <strong className="text-amber-950 block">Yeni Soru (Transfer):</strong>
                  <p className="text-amber-900 font-semibold">"{r.new_question}"</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
