import React, { useEffect, useState } from 'react';
import { HelpCircle, CheckCircle2, MessageSquare, ArrowRight, Plus } from 'lucide-react';
import { useScience } from '../../context/ScienceContext';
import { AiResearchAssistant } from '../../components/common/AiResearchAssistant';

export const QuestionPoolPage: React.FC = () => {
  const { questions, addQuestion } = useScience();
  const [newQuestionText, setNewQuestionText] = useState<string>('');
  const showAiGuide = true;
  const [activities, setActivities] = useState<any[]>([]);
  const [activityId, setActivityId] = useState('');
  const [loadError, setLoadError] = useState('');
  useEffect(() => { fetch('/api/activities/catalog',{credentials:'include'}).then(async r=>{if(!r.ok)throw new Error('Etkinlik kataloğu yüklenemedi.');const data=await r.json();setActivities(data.activities||[]);}).catch(e=>setLoadError(e.message)); }, []);

  const handleCreateQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (newQuestionText.trim().length > 5) {
      const activity=activities.find(a=>a.id===activityId);
      if (!activity) return;
      void addQuestion(newQuestionText, activity.core_id, activityId);
      setNewQuestionText('');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="border-b pb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <HelpCircle className="w-7 h-7 text-amber-600" />
            <span>❓ Öğrenci Soruları Havuzu</span>
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Türettiğin tüm araştırma soruları, AI düşünme ipuçları ve öğretmen değerlendirme durumları.
          </p>
        </div>
      </div>

      {/* New Question Form with Pedagojik AI Assistant */}
      <div className="nature-card p-6 bg-amber-50/50 border-amber-200 space-y-4">
        <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
          <Plus className="w-4 h-4 text-amber-700" />
          <span>Yeni Bir Araştırma Sorusu Türet</span>
        </h3>

        <form onSubmit={handleCreateQuestion} className="space-y-3">
          <label className="block text-xs font-semibold">Etkinlik<select required value={activityId} onChange={e=>setActivityId(e.target.value)} className="mt-1 block w-full rounded-xl border bg-white p-3"><option value="">Etkinlik seçin</option>{activities.map(a=><option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></label>
          {loadError&&<p role="alert" className="text-sm text-red-700">{loadError}</p>}
          <textarea
            value={newQuestionText}
            onChange={(e) => setNewQuestionText(e.target.value)}
            placeholder="Doğa hakkında merak ettiğin ölçülebilir ve araştırılabilir sorunu yaz..."
            rows={3}
            className="w-full p-3 border border-slate-300 rounded-xl text-xs text-slate-900 outline-none focus:ring-2 focus:ring-amber-600 bg-white"
          />

          {showAiGuide && (
            <AiResearchAssistant
              questionText={newQuestionText}
              gradeLevel="5-6"
              coreName="Benim Ağacım"
            />
          )}

          <button
            type="submit"
            disabled={!newQuestionText.trim() || !activityId}
            className={`px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-all shadow-sm ${
              newQuestionText.trim() ? 'bg-amber-600 hover:bg-amber-700 cursor-pointer' : 'bg-slate-300 cursor-not-allowed'
            }`}
          >
            Sorumu Öğretmen Havuzuna Gönder
          </button>
        </form>
      </div>

      {/* Existing Student Questions List */}
      <div className="space-y-4">
        <h3 className="font-bold text-sm text-slate-800">Türetilen Soruların ve Durumları ({questions.length})</h3>

        {questions.map((q) => (
          <div key={q.id} className="nature-card p-6 border-l-4 border-l-amber-500 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 uppercase">
                {q.student_name || 'Katılımcı'} • {q.day_number}. Gün Sorusu
              </span>
              {q.transferred_to_next_research ? (
                <span className="bg-amber-100 text-amber-900 text-xs font-extrabold px-3 py-1 rounded-full flex items-center gap-1">
                  <ArrowRight className="w-3.5 h-3.5" />
                  Sonraki Araştırmaya Aktarıldı
                </span>
              ) : (
                <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {q.status}
                </span>
              )}
            </div>

            <h3 className="text-base font-bold text-slate-900">"{q.question_text}"</h3>

            {q.teacher_feedback && (
              <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <strong>Öğretmen Değerlendirmesi (Rubrik: {q.teacher_score}/4):</strong> {q.teacher_feedback}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
