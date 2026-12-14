import { GradeLevel } from '../types';

export interface ScaffoldingAnalysis {
  isClear: boolean;
  isResearchable: boolean;
  isMeasurable: boolean;
  hasVariable: boolean;
  feedbackPrompts: string[];
  suggestedQuestionsToAskOneself: string[];
}

export function analyzeQuestionForScaffolding(
  questionText: string,
  gradeLevel: GradeLevel = '5-6',
  _coreName: string = 'Benim Ağacım'
): ScaffoldingAnalysis {
  const text = questionText.trim().toLowerCase();

  // 1. Measurability keywords (saat, metre, cm, derece, nem, gram, adet, % vb.)
  const measureKeywords = ['saat', 'metre', 'cm', 'derece', 'nem', 'sıcaklık', 'boy', 'sayı', 'yüzde', '%', 'kaç', 'ne kadar', 'süre', 'dakika'];
  const isMeasurable = measureKeywords.some(kw => text.includes(kw));

  // 2. Variable / Comparison keywords (farklı, değişiyor, gölge, güneş, açık, ağaç altı, karşılaştır vb.)
  const variableKeywords = ['farklı', 'değişiyor', 'gölge', 'güneş', 'açık', 'ağaç altı', 'karşılaştır', 'oranı', 'etki', 'ilişki'];
  const hasVariable = variableKeywords.some(kw => text.includes(kw));

  // 3. Vague / Subjective keywords (güzel, mutlu, iyi, sevimli, Neden vb.)
  const vagueKeywords = ['güzel', 'mutlu', 'iyi', 'sevimli', 'hoş'];
  const containsVagueWord = vagueKeywords.some(kw => text.includes(kw));

  const isClear = text.length > 15 && !containsVagueWord;
  const isResearchable = text.length > 10 && (isMeasurable || hasVariable || text.endsWith('mi?') || text.endsWith('mı?') || text.endsWith('mu?'));

  const feedbackPrompts: string[] = [];
  const suggestedQuestionsToAskOneself: string[] = [];

  if (containsVagueWord) {
    feedbackPrompts.push('Soru içinde "güzel" veya "iyi" gibi kişiden kişiye değişen öznel ifadeler var.');
    suggestedQuestionsToAskOneself.push('Herkesin aynı şekilde gözlemleyebileceği neyi inceleyebilirsin?');
  }

  if (!isMeasurable) {
    feedbackPrompts.push('Sorunda sayısal olarak ölçülebilecek bir değişken (zaman, uzunluk, sıcaklık, nem, adet) henüz belirgin değil.');
    if (gradeLevel === '5-6') {
      suggestedQuestionsToAskOneself.push('Bu araştırmada şerit metre, termometre veya nem probu ile neyi sayabilir ya da ölçebilirsin?');
    } else {
      suggestedQuestionsToAskOneself.push('Bağımlı değişken olarak hangi sayısal birimi (% , cm, °C, dakika) takip edeceksin?');
    }
  }

  if (!hasVariable) {
    feedbackPrompts.push('Hangi iki durumu, alanı veya zaman dilimini karşılaştıracağın henüz net görünmüyor.');
    if (gradeLevel === '5-6') {
      suggestedQuestionsToAskOneself.push('Ağaç altı ile güneşli alan ya da saat 10:00 ile 12:00 arasında neyi karşılaştırabilirsin?');
    } else {
      suggestedQuestionsToAskOneself.push('Açık alan ile gölgeli alan arasındaki hangi bağımsız değişkeni inceleyeceksin?');
    }
  }

  if (isClear && isMeasurable && hasVariable) {
    feedbackPrompts.push('Mükemmel! Sorum hem araştırılabilir hem de ölçülebilir bir değişken içeriyor.');
    suggestedQuestionsToAskOneself.push('Bu ölçümü gün içinde kaç kez tekrarlamayı planlıyorsun?');
  }

  return {
    isClear,
    isResearchable,
    isMeasurable,
    hasVariable,
    feedbackPrompts,
    suggestedQuestionsToAskOneself
  };
}
