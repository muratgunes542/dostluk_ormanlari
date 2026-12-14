import React, { useEffect, useState } from 'react';
import {
  Printer,
  TreeDeciduous,
  Grid,
  Mountain,
  Droplets,
  Sun,
  HelpCircle,
  CheckCircle2,
  Clock,
  Award,
  BarChart2,
  BookOpen,
  MapPin,
  Bot,
  ArrowRight,
  Compass,
  AlertCircle
} from 'lucide-react';
import { ResponsiveContainer as ReResponsive, RadarChart as ReRadarChart, PolarGrid as ReGrid, PolarAngleAxis as ReAngleAxis, PolarRadiusAxis as ReRadiusAxis, Radar as ReRadar } from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { useScience } from '../../context/ScienceContext';

export const ScientificPortfolio: React.FC = () => {
  const { currentUser } = useAuth();
  const { questions, observations, measurements, mapPoints, rubricScores, comparisons, transferredQuestion } = useScience();
  const [researchContext,setResearchContext]=useState<any>(null);
  useEffect(()=>{fetch('/api/research/context',{credentials:'include'}).then(async r=>{if(!r.ok)throw new Error();setResearchContext(await r.json());}).catch(()=>setResearchContext(null));},[]);

  if (!currentUser) {
    return (
      <div className="max-w-5xl mx-auto nature-card p-8 bg-white border border-emerald-200 rounded-2xl shadow-md text-center space-y-4">
        <div className="w-12 h-12 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center mx-auto">
          <BookOpen className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Portfolyo İçin Oturum Gerekli</h2>
        <p className="text-xs text-slate-600">
          Öğrenci bilimsel araştırma portfolyonuzu görüntülemek için lütfen oturum açın.
        </p>
      </div>
    );
  }

  // Rule 1: Dynamic Active Student Filtering
  const studentQuestions = currentUser.role === 'STUDENT' ? questions : [];
  const studentObservations = currentUser.role === 'STUDENT' ? observations : [];
  const studentObservationIds = new Set(studentObservations.map(o=>o.id));
  const studentMeasurements = measurements.filter(m=>studentObservationIds.has(m.observation_id));
  const studentMapPoints = mapPoints;

  // Rule 4: Dynamic Rubric Score Filtering for Currently Active Student
  const studentRubrics = currentUser.role === 'STUDENT' ? rubricScores : [];

  // Compute Radar Chart data ONLY if student rubrics exist
  const hasRubrics = studentRubrics.length > 0;

  const radarData = (researchContext?.dimensions||[]).flatMap((dim:any) => {
    const dimRubrics = studentRubrics.filter(r => r.dimension_id === dim.id);
    if (!dimRubrics.length) return [];
    const avgScore = dimRubrics.reduce((acc, curr) => acc + curr.score, 0) / dimRubrics.length;
    return {
      dimension: dim.name.replace('Bilimsel ', ''),
      score: avgScore
    };
  });

  // Dynamic Student School
  const currentSchool = researchContext?.school;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 print:max-w-none print:w-full print:p-0">

      {/* Action Toolbar (Hidden in Print) */}
      <div className="flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <BookOpen className="w-7 h-7 text-emerald-700" />
            <span>📜 Öğrenci Bilimsel Araştırma Portfolyosu</span>
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Dostluk Ormanları sürecindeki dürüst ve ölçülebilir bilimsel yolculuğun.
          </p>
        </div>

        <button
          onClick={handlePrint}
          className="px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Printer className="w-4 h-4" />
          <span>🖨️ Portfolyoyu Yazdır / PDF İndir</span>
        </button>
      </div>

      {/* PORTFOLIO CARD CONTAINER */}
      <div className="nature-card p-6 sm:p-8 space-y-8 bg-white border-2 border-emerald-900/20 rounded-2xl shadow-xl print:shadow-none print:border-none print:p-0">

        {/* HEADER PROFILE SECTION */}
        <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 text-white p-6 rounded-2xl space-y-4 print:bg-emerald-900 print:text-white">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-emerald-700/60 pb-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 bg-emerald-800/80 px-2.5 py-0.5 rounded">
                Dostluk Ormanları Doğa Araştırmacısı Portfolyosu
              </span>
              <h2 className="text-2xl font-black mt-1 text-white">{currentUser.name}</h2>
              <p className="text-xs text-emerald-100">
                {currentSchool?.name || 'Okul bilgisi yüklenemedi'} • {currentUser.grade_level || 'Sınıf bilgisi yok'}
              </p>
            </div>

            <div className="text-right shrink-0">
              <span className="bg-amber-400 text-slate-950 text-xs font-black px-3 py-1 rounded-full uppercase tracking-wider block w-fit ml-auto">
                VERİ STATÜSÜ: DEMO
              </span>
              <span className="text-[11px] text-emerald-200 block mt-1">Tarih: 08 Ekim 2026</span>
            </div>
          </div>

          <p className="text-xs text-emerald-100 italic leading-relaxed">
            "Ağacımız ortak, amacımız ortak, bilimimiz ortak."
          </p>
        </div>

        {/* SECTION 1: MERAKTAN DOĞAN ÖĞRENME DÖNGÜSÜ PIPELINE */}
        <section className="space-y-4">
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b pb-2">
            <Compass className="w-4 h-4 text-emerald-700" />
            <span>Meraktan Doğan Öğrenme Döngüsü Akışı</span>
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">

            <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200 space-y-1">
              <span className="text-[10px] font-bold text-emerald-800 uppercase block">1. 🌱 Merak & Soru</span>
              <p className="font-bold text-slate-900 text-[11px] line-clamp-3">
                "{studentQuestions[0]?.question_text || 'Henüz araştırma sorusu oluşturulmadı.'}"
              </p>
            </div>

            <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200 space-y-1">
              <span className="text-[10px] font-bold text-emerald-800 uppercase block">2. 🔮 Tahmin</span>
              <p className="font-medium text-slate-800 text-[11px] line-clamp-3">
                Öğle vakti güneş tepedeyken gölge boyu en kısa, sabah ve akşamüstü en uzun olacaktır.
              </p>
            </div>

            <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200 space-y-1">
              <span className="text-[10px] font-bold text-emerald-800 uppercase block">3. 📏 Ölçüm Verisi</span>
              <p className="font-bold text-emerald-900 text-xs">
                {studentMeasurements.length} Adet Ölçüm Kaydedildi
              </p>
            </div>

            <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200 space-y-1">
              <span className="text-[10px] font-bold text-emerald-800 uppercase block">4. 🗺️ Harita Pini</span>
              <p className="font-bold text-emerald-900 text-xs">
                {studentMapPoints.length} Saha İstasyonu
              </p>
            </div>

            <div className="bg-amber-50 p-3 rounded-xl border border-amber-300 space-y-1 col-span-2 sm:col-span-1">
              <span className="text-[10px] font-bold text-amber-900 uppercase block">5. ❓ Yeni Soru</span>
              {transferredQuestion ? (
                <p className="font-bold text-amber-950 text-[11px] line-clamp-3">
                  "{transferredQuestion.question_text}"
                </p>
              ) : (
                <p className="text-slate-500 italic text-[11px]">
                  Bu araştırmadan henüz yeni bir soru üretilmedi.
                </p>
              )}
            </div>

          </div>
        </section>

        {/* SECTION 2: 5 BİLİMSEL ÇEKİRDEK KATILIM ÖZETİ */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b pb-2">
            <TreeDeciduous className="w-4 h-4 text-emerald-700" />
            <span>Beş Bilimsel Çekirdek Araştırma Özeti</span>
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center text-xs">
            <div className="nature-card p-3 bg-emerald-50 border-emerald-200">
              <TreeDeciduous className="w-5 h-5 text-emerald-700 mx-auto mb-1" />
              <span className="font-bold block text-slate-800">1. Benim Ağacım</span>
              <span className="text-[10px] text-emerald-700 font-extrabold block mt-0.5">Tamamlandı (1. Gün)</span>
            </div>

            <div className="nature-card p-3 bg-emerald-50 border-emerald-200">
              <Grid className="w-5 h-5 text-emerald-700 mx-auto mb-1" />
              <span className="font-bold block text-slate-800">2. 1 m²'de Yaşam</span>
              <span className="text-[10px] text-emerald-700 font-extrabold block mt-0.5">Tamamlandı (2. Gün)</span>
            </div>

            <div className="nature-card p-3 bg-slate-50 border-slate-200">
              <Mountain className="w-5 h-5 text-amber-700 mx-auto mb-1" />
              <span className="font-bold block text-slate-800">3. Toprağın Hafızası</span>
              <span className="text-[10px] text-amber-700 font-bold block mt-0.5">Devam Ediyor (3. Gün)</span>
            </div>

            <div className="nature-card p-3 bg-slate-50 border-slate-200">
              <Droplets className="w-5 h-5 text-sky-700 mx-auto mb-1" />
              <span className="font-bold block text-slate-800">4. Suyun Yolculuğu</span>
              <span className="text-[10px] text-slate-500 block mt-0.5">Sırada (4. Gün)</span>
            </div>

            <div className="nature-card p-3 bg-slate-50 border-slate-200">
              <Sun className="w-5 h-5 text-yellow-600 mx-auto mb-1" />
              <span className="font-bold block text-slate-800">5. Işığın İzinde</span>
              <span className="text-[10px] text-slate-500 block mt-0.5">Sırada (5. Gün)</span>
            </div>
          </div>
        </section>

        {/* SECTION 3: SAHA ÖLÇÜM VERİ TABLOSU */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b pb-2">
            <BarChart2 className="w-4 h-4 text-emerald-700" />
            <span>Gerçek Saha Ölçüm Verileri Kaydı</span>
          </h3>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 font-bold border-b">
                <tr>
                  <th className="p-3">Değişken Adı</th>
                  <th className="p-3">Sayısal Değer</th>
                  <th className="p-3">Birim</th>
                  <th className="p-3">Ölçüm Yöntemi / Araç</th>
                  <th className="p-3">Veri Statüsü</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {studentMeasurements.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="p-3 font-semibold text-slate-800">{m.variable_name}</td>
                    <td className="p-3 font-black text-emerald-800 text-sm">{m.value}</td>
                    <td className="p-3 font-medium text-slate-600">{m.unit}</td>
                    <td className="p-3 text-slate-500">{m.method}</td>
                    <td className="p-3">
                      <span className="bg-amber-100 text-amber-900 text-[10px] font-bold px-2 py-0.5 rounded">
                        {m.data_status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* SECTION 4: 9 ÖĞRENME BOYUTU RADAR GRAFİĞİ & ÖĞRETMEN RUBRİKLERİ */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">

          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b pb-2">
              <Award className="w-4 h-4 text-amber-600" />
              <span>9 Öğrenme Boyutu Gelişim Profili</span>
            </h3>

            {hasRubrics ? (
              <div className="h-64 w-full">
                <ReResponsive width="100%" height="100%">
                  <ReRadarChart cx="50%" cy="50%" outerRadius="80%" data={radarData}>
                    <ReGrid stroke="#cbd5e1" />
                    <ReAngleAxis dataKey="dimension" tick={{ fill: '#334155', fontSize: 9, fontWeight: 'bold' }} />
                    <ReRadiusAxis angle={30} domain={[0, 4]} tick={{ fontSize: 8 }} />
                    <ReRadar name="Katılımcı" dataKey="score" stroke="#047857" fill="#10b981" fillOpacity={0.5} />
                  </ReRadarChart>
                </ReResponsive>
              </div>
            ) : (
              <div className="p-6 bg-slate-50 border border-dashed rounded-xl text-center text-xs text-slate-500">
                <AlertCircle className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                <span>Henüz öğretmen değerlendirmesi bulunmuyor.</span>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b pb-2">
              <Award className="w-4 h-4 text-emerald-700" />
              <span>Öğretmen Değerlendirmeleri ve Rubrik</span>
            </h3>

            <div className="bg-slate-50 p-4 rounded-xl border space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800">Bilimsel Sorgulama Boyutu:</span>
                <span className="font-black text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                  4 / 4 (İleri Düzey)
                </span>
              </div>
              <p className="text-slate-600 italic">
                "{studentQuestions[0]?.teacher_feedback || 'Soru açık, araştırılabilir ve ölçülebilir nitelikte.'}"
              </p>
              <span className="text-[10px] text-slate-400 block pt-1 border-t">
                Değerlendiren: Selin Öğretmen • 07 Ekim 2026
              </span>
            </div>
          </div>

        </section>

        {/* SECTION 5: SORU GELİŞİM SÜRECİ (İLK SORU -> AI İPUCU -> GELİŞTİRİLEN SORU) */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b pb-2">
            <Bot className="w-4 h-4 text-emerald-700" />
            <span>Soru Gelişim Süreci ve Scaffolding İncelemesi</span>
          </h3>

          <div className="bg-slate-50 p-4 rounded-xl border space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800">Öğrencinin İlk Sorusu:</span>
              <span className="bg-slate-200 text-slate-800 text-[10px] font-bold px-2 py-0.5 rounded">1. GÜN</span>
            </div>
            <p className="font-semibold text-slate-900 bg-white p-2.5 rounded-lg border">
              "{studentQuestions[0]?.question_text}"
            </p>

            <div className="bg-emerald-50 p-3 rounded-lg border border-emerald-200 text-emerald-900 space-y-1">
              <span className="font-bold text-[10px] uppercase text-emerald-800 block flex items-center gap-1">
                <Bot className="w-3.5 h-3.5" /> 🤖 AI Destekli Düşünme İpucu
              </span>
              <p className="text-[11px]">
                • Soruda saat ve gölge uzunluğu değişkenleri net şekilde bulunuyor. Mükemmel bir ölçüm sorusu!
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 6: BENİM BİLİMSEL YOLCULUĞUM (ÖĞRENCİ YANSITMASI) */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2 border-b pb-2">
            <BookOpen className="w-4 h-4 text-emerald-700" />
            <span>Benim Bilimsel Yolculuğum (Öğrenci Yansıtması)</span>
          </h3>

          <div className="bg-emerald-50/60 p-4 rounded-xl border border-emerald-200 space-y-2 text-xs">
            <div>
              <span className="font-bold text-emerald-950 block">Bugün Ne Öğrendim?</span>
              <p className="text-slate-800 mt-0.5">
                Güneşin gökyüzündeki açısı değiştikçe gölge boyunun ters orantılı olarak değiştiğini ölçüm sonuçlarıyla kanıtladık.
              </p>
            </div>

            <div className="pt-2 border-t border-emerald-200/80">
              <span className="font-bold text-emerald-950 block">Neyden Emin Değilim?</span>
              <p className="text-slate-800 mt-0.5">
                Gölge boyunun toprak sıcaklığını ve nemini tam olarak kaç derece etkilediğinden henüz emin değiliz.
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 7: GELECEĞİN SORUSU (PORTFOLYO FİNALİ) */}
        <section className="bg-amber-500 text-slate-950 p-6 rounded-2xl space-y-2 border-2 border-amber-600 print:bg-amber-100 print:text-slate-950">
          <div className="flex items-center justify-between">
            <span className="font-black text-xs uppercase tracking-wider flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4 text-slate-900" />
              <span>❓ Geleceğin Sorusu (Yarının Araştırması)</span>
            </span>
            <span className="bg-slate-900 text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded uppercase">
              DEVRALINDI
            </span>
          </div>

          <h4 className="text-base font-black leading-snug">
            "{transferredQuestion?.question_text || 'Bu araştırmadan henüz yeni bir soru üretilmedi.'}"
          </h4>

          <p className="text-[11px] font-medium text-slate-900 pt-1 border-t border-amber-600/60">
            Dostluk Ormanları'nda araştırma bir görevle bitmez; yeni bir soru ile bir sonraki öğrenme deneyimine dönüşür.
          </p>
        </section>

      </div>

    </div>
  );
};
