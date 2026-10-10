import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Compass,
  HelpCircle,
  Sparkles,
  BarChart2,
  Save,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  TreeDeciduous
} from 'lucide-react';
import { MOCK_ACTIVITIES, MOCK_MEASUREMENTS } from '../../services/mockDataService';
import { AiResearchAssistant } from '../../components/common/AiResearchAssistant';
import { useScience } from '../../context/ScienceContext';

export const DayResearchFlow: React.FC = () => {
  const { activityId } = useParams<{ activityId: string }>();
  const navigate = useNavigate();
  const { addQuestion } = useScience();

  const activity = MOCK_ACTIVITIES.find(a => a.id === activityId) || MOCK_ACTIVITIES[0];

  // Steps state
  const [currentStep, setCurrentStep] = useState<number>(1);

  // Form states
  const [questionText, setQuestionText] = useState<string>(
    'Ağacın gölgesi gün içinde saat saat nasıl değişiyor?'
  );
  const [predictionText, setPredictionText] = useState<string>(
    'Öğle vakti güneş en tepedeyken gölge boyu en kısa, sabah ve akşamüstü en uzun olacaktır.'
  );
  const [measurements] = useState(MOCK_MEASUREMENTS.slice(2, 5));
  const [reflectionLearned, setReflectionLearned] = useState<string>(
    'Güneşin gökyüzündeki açısı değiştikçe gölge boyunun ters orantılı olarak değiştiğini ölçüm sonuçlarıyla kanıtladık.'
  );
  const [reflectionUncertain, setReflectionUncertain] = useState<string>(
    'Gölge boyunun toprak sıcaklığını ve nemini tam olarak kaç derece etkilediğinden henüz emin değiliz.'
  );
  const [newResearchQuestion, setNewResearchQuestion] = useState<string>(
    'Gölge değişirken ağacın altındaki toprak nemi de gölgeyle ilişkili olarak değişiyor mu?'
  );
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);

  const handleNextStep = () => {
    if (currentStep < 5) {
      setCurrentStep(prev => prev + 1);
    }
  };

  const handlePrevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const handleSubmitFlow = (e: React.FormEvent) => {
    e.preventDefault();
    if (newResearchQuestion && newResearchQuestion.trim().length > 5) {
      addQuestion(newResearchQuestion, activity.core_id, activity.id);
    }
    setIsSubmitted(true);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">

      {/* Header & Back Button */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate('/student')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:text-emerald-900 bg-emerald-100/80 px-3 py-1.5 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Araştırmalarıma Dön</span>
        </button>

        <span className="text-xs font-bold bg-emerald-900 text-emerald-100 px-3 py-1 rounded-full">
          {activity.code} • 1. Gün Saha Çalışması
        </span>
      </div>

      {/* Activity Title Banner */}
      <div className="nature-card p-6 bg-gradient-to-r from-emerald-900 to-teal-800 text-white space-y-2">
        <div className="flex items-center gap-2 text-emerald-300 text-xs font-bold uppercase tracking-wider">
          <TreeDeciduous className="w-4 h-4" />
          <span>Çekirdek: Benim Ağacım</span>
        </div>
        <h1 className="text-xl sm:text-2xl font-black">{activity.name}</h1>
        <p className="text-xs text-emerald-100 leading-relaxed max-w-3xl">
          {activity.description}
        </p>
      </div>

      {/* Pedagojik Adım İlerleme Çubuğu */}
      <div className="nature-card p-4">
        <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-2">
          <span>Meraktan Doğan Öğrenme Döngüsü</span>
          <span>Adım {currentStep} / 5</span>
        </div>

        <div className="grid grid-cols-5 gap-1.5 text-[10px] font-bold text-center">
          <div className={`p-2 rounded-lg transition-colors ${currentStep === 1 ? 'bg-emerald-800 text-white shadow-sm' : 'bg-slate-100 text-slate-600'}`}>
            1. KEŞFET & SOR
          </div>
          <div className={`p-2 rounded-lg transition-colors ${currentStep === 2 ? 'bg-emerald-800 text-white shadow-sm' : 'bg-slate-100 text-slate-600'}`}>
            2. TAHMİN ET
          </div>
          <div className={`p-2 rounded-lg transition-colors ${currentStep === 3 ? 'bg-emerald-800 text-white shadow-sm' : 'bg-slate-100 text-slate-600'}`}>
            3. ÖLÇ & KAYDET
          </div>
          <div className={`p-2 rounded-lg transition-colors ${currentStep === 4 ? 'bg-emerald-800 text-white shadow-sm' : 'bg-slate-100 text-slate-600'}`}>
            4. YORUMLA & KANIT
          </div>
          <div className={`p-2 rounded-lg transition-colors ${currentStep === 5 ? 'bg-amber-600 text-white shadow-sm' : 'bg-amber-100 text-amber-900'}`}>
            5. YENİ SORU!
          </div>
        </div>
      </div>

      {/* Flow Steps Content */}
      <div className="nature-card p-6 min-h-[380px] flex flex-col justify-between">

        {/* Step 1: KEŞFET & SOR */}
        {currentStep === 1 && (
          <div className="space-y-4 animate-fadeIn">
            <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
              <Compass className="w-5 h-5 text-emerald-700" />
              <span>Adım 1: Başlangıç Merakı ve Araştırma Sorusu</span>
            </div>

            <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-200 text-xs text-emerald-900 space-y-1">
              <span className="font-bold block uppercase tracking-wider text-[10px] text-emerald-700">Başlangıç Merakı</span>
              <p className="font-medium text-sm">"{activity.initial_curiosity}"</p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-800">
                Araştırma Sorum (Açık, ölçülebilir ve araştırılabilir olmalı):
              </label>
              <textarea
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                rows={3}
                className="w-full p-3 border border-slate-300 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-emerald-600 outline-none"
              />
            </div>

            {/* AI Scaffolding Assistant for Step 1 Question */}
            <AiResearchAssistant questionText={questionText} gradeLevel="5-6" coreName="Benim Ağacım" />
          </div>
        )}

        {/* Step 2: TAHMİN ET */}
        {currentStep === 2 && (
          <div className="space-y-4 animate-fadeIn">
            <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
              <Sparkles className="w-5 h-5 text-emerald-700" />
              <span>Adım 2: Tahminini Oluştur</span>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-800">
                Saha Ölçümüne Çıkmadan Önce Tahminin Nedir?
              </label>
              <textarea
                value={predictionText}
                onChange={(e) => setPredictionText(e.target.value)}
                rows={4}
                className="w-full p-3 border border-slate-300 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-emerald-600 outline-none"
              />
              <p className="text-[11px] text-slate-500 italic">
                💡 Doğru veya yanlış tahmin yoktur; bilimi ilginç kılan, sonucun tahminimizden farklı çıkmasıdır!
              </p>
            </div>
          </div>
        )}

        {/* Step 3: ÖLÇ & KAYDET */}
        {currentStep === 3 && (
          <div className="space-y-4 animate-fadeIn">
            <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
              <BarChart2 className="w-5 h-5 text-emerald-700" />
              <span>Adım 3: Saha Ölçümleri ve Veri Tablosu</span>
            </div>

            <p className="text-xs text-slate-600">
              Ağaç DO-AG-001 dibinde şerit metre ile alınan gölge boyu ölçümleri:
            </p>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 font-bold border-b">
                  <tr>
                    <th className="p-3">Değişken Adı</th>
                    <th className="p-3">Ölçülen Değer</th>
                    <th className="p-3">Birim</th>
                    <th className="p-3">Ölçüm Yöntemi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {measurements.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="p-3 font-semibold text-slate-800">{m.variable_name}</td>
                      <td className="p-3 font-extrabold text-emerald-800">{m.value}</td>
                      <td className="p-3 font-medium text-slate-600">{m.unit}</td>
                      <td className="p-3 text-slate-500">{m.method}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Step 4: YORUMLA & KANIT */}
        {currentStep === 4 && (
          <div className="space-y-4 animate-fadeIn">
            <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
              <CheckCircle2 className="w-5 h-5 text-emerald-700" />
              <span>Adım 4: Yansıtma ve Kanıta Dayalı Yorum</span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Bugün Ne Öğrendim? (Kanıtın Nedir?)
                </label>
                <textarea
                  value={reflectionLearned}
                  onChange={(e) => setReflectionLearned(e.target.value)}
                  rows={2}
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-emerald-600 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  Neyden Emin Değilim?
                </label>
                <textarea
                  value={reflectionUncertain}
                  onChange={(e) => setReflectionUncertain(e.target.value)}
                  rows={2}
                  className="w-full p-2.5 border border-slate-300 rounded-xl text-xs text-slate-800 focus:ring-2 focus:ring-emerald-600 outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {/* Step 5: YENİ SORU! (PEDAGOJİK FİNAL) */}
        {currentStep === 5 && (
          <div className="space-y-4 animate-fadeIn">
            <div className="bg-amber-500 text-slate-950 p-4 rounded-xl font-bold text-xs flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-slate-900 shrink-0" />
                <span>Kritik İlke: Etkinlik Yeni Bir Soru Üretildiğinde Tamamlanır!</span>
              </div>
              <span className="bg-slate-900 text-amber-300 px-2 py-0.5 rounded text-[10px]">GÜN 2 TRANSFERİ</span>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-900">
                Bu Araştırmadan Doğan YENİ Sorum (Yarının Araştırmasına Aktarılacak):
              </label>
              <textarea
                value={newResearchQuestion}
                onChange={(e) => setNewResearchQuestion(e.target.value)}
                rows={3}
                className="w-full p-3 border-2 border-amber-500 rounded-xl text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-amber-600 outline-none bg-amber-50/30"
              />
            </div>

            {/* AI Scaffolding Assistant for Step 5 New Question */}
            <AiResearchAssistant questionText={newResearchQuestion} gradeLevel="5-6" coreName="Toprağın Hafızası" />

            {isSubmitted && (
              <div className="p-4 bg-emerald-100 text-emerald-900 rounded-xl text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>Tebrikler Ada! Araştırma kaydın ve yeni sorun öğretmen havuzuna başarıyla gönderildi!</span>
              </div>
            )}
          </div>
        )}

        {/* Controls Navigation Buttons */}
        <div className="flex items-center justify-between pt-6 border-t mt-6">
          <button
            onClick={handlePrevStep}
            disabled={currentStep === 1}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
              currentStep === 1 ? 'opacity-40 cursor-not-allowed bg-slate-100 text-slate-400' : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Önceki Adım</span>
          </button>

          {currentStep < 5 ? (
            <button
              onClick={handleNextStep}
              className="px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm"
            >
              <span>Sonraki Adıma Geç</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={handleSubmitFlow}
              className="px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-black flex items-center gap-1.5 transition-all shadow-md"
            >
              <Save className="w-4 h-4" />
              <span>Yeni Sorumla Araştırmayı Kaydet!</span>
            </button>
          )}
        </div>

      </div>

    </div>
  );
};
