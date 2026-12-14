import React from 'react';
import { Bot, HelpCircle, CheckCircle2, AlertTriangle, Lightbulb } from 'lucide-react';
import { analyzeQuestionForScaffolding } from '../../services/aiScaffoldingEngine';
import { GradeLevel } from '../../types';

interface AiResearchAssistantProps {
  questionText: string;
  gradeLevel?: GradeLevel;
  coreName?: string;
  onApplySelfThought?: () => void;
}

export const AiResearchAssistant: React.FC<AiResearchAssistantProps> = ({
  questionText,
  gradeLevel = '5-6',
  coreName = 'Benim Ağacım',
  onApplySelfThought: _onApplySelfThought
}) => {
  if (!questionText || questionText.trim().length < 5) {
    return (
      <div className="nature-card p-4 bg-slate-50 border-dashed border-slate-300 text-xs text-slate-500 flex items-center gap-2">
        <Bot className="w-4 h-4 text-emerald-700 shrink-0 animate-bounce" />
        <span>Araştırma sorunu yukarıya yazmaya başladığında <strong>🤖 Pedagojik AI Rehberi</strong> sana ipuçları sunacaktır.</span>
      </div>
    );
  }

  const analysis = analyzeQuestionForScaffolding(questionText, gradeLevel, coreName);

  return (
    <div className="nature-card p-5 bg-gradient-to-br from-emerald-50/80 via-white to-teal-50/60 border-emerald-300 space-y-4 shadow-sm animate-fadeIn">

      {/* Header Badge */}
      <div className="flex items-center justify-between border-b border-emerald-200/80 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-emerald-800 text-emerald-100 rounded-lg shadow-2xs">
            <Bot className="w-4 h-4" />
          </div>
          <span className="font-extrabold text-xs text-emerald-950">
            🤖 AI Destekli Soru Rehberi (Düşünme İpucu)
          </span>
        </div>
        <span className="bg-emerald-100 text-emerald-900 border border-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full">
          {gradeLevel}. Sınıf Seviyesi
        </span>
      </div>

      {/* 4 Dimension Status Indicators */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-bold">

        <div className={`p-2 rounded-lg border flex items-center gap-1.5 ${
          analysis.isClear ? 'bg-emerald-100/90 text-emerald-900 border-emerald-300' : 'bg-amber-50 text-amber-900 border-amber-300'
        }`}>
          {analysis.isClear ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />}
          <span>Açıklık: {analysis.isClear ? 'Net' : 'Muğlak'}</span>
        </div>

        <div className={`p-2 rounded-lg border flex items-center gap-1.5 ${
          analysis.isResearchable ? 'bg-emerald-100/90 text-emerald-900 border-emerald-300' : 'bg-amber-50 text-amber-900 border-amber-300'
        }`}>
          {analysis.isResearchable ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />}
          <span>Araştırılabilir Mi? {analysis.isResearchable ? 'Evet' : 'Geliştirilebilir'}</span>
        </div>

        <div className={`p-2 rounded-lg border flex items-center gap-1.5 ${
          analysis.isMeasurable ? 'bg-emerald-100/90 text-emerald-900 border-emerald-300' : 'bg-amber-50 text-amber-900 border-amber-300'
        }`}>
          {analysis.isMeasurable ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />}
          <span>Ölçülebilir Mi? {analysis.isMeasurable ? 'Ölçüm Var' : 'Eksik'}</span>
        </div>

        <div className={`p-2 rounded-lg border flex items-center gap-1.5 ${
          analysis.hasVariable ? 'bg-emerald-100/90 text-emerald-900 border-emerald-300' : 'bg-amber-50 text-amber-900 border-amber-300'
        }`}>
          {analysis.hasVariable ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />}
          <span>Değişken / Karşılaştırma: {analysis.hasVariable ? 'Mevcut' : 'Belirsiz'}</span>
        </div>

      </div>

      {/* Thinking Feedback Prompts */}
      <div className="bg-white p-3.5 rounded-xl border border-emerald-200 text-xs text-slate-800 space-y-2">
        <div className="font-bold text-emerald-900 flex items-center gap-1.5">
          <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" />
          <span>Sorunu Geliştirmen İçin Düşünme Fikirleri:</span>
        </div>

        {analysis.feedbackPrompts.map((fp, i) => (
          <p key={i} className="text-slate-700 leading-relaxed font-medium">
            • {fp}
          </p>
        ))}

        <div className="pt-2 border-t border-slate-100 space-y-1">
          <span className="font-bold text-slate-900 text-[11px] block">Kendine Şu Soruları Sor:</span>
          {analysis.suggestedQuestionsToAskOneself.map((sq, i) => (
            <div key={i} className="bg-amber-50/80 p-2 rounded-lg border border-amber-200 text-amber-950 font-semibold text-[11px] flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>"{sq}"</span>
            </div>
          ))}
        </div>
      </div>

      {/* Pedagogical Disclaimer */}
      <div className="text-[10px] text-emerald-800 font-medium bg-emerald-100/60 p-2 rounded-lg border border-emerald-200/60 flex items-center justify-between">
        <span>💡 AI senin yerine soru yazmaz; sorunu kendi düşüncenle geliştirmene yardımcı olur.</span>
      </div>

    </div>
  );
};
