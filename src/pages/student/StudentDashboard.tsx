import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  TreeDeciduous,
  Grid,
  Mountain,
  Droplets,
  Sun,
  ArrowRight,
  Sparkles,
  HelpCircle,
  BarChart2,
  CheckCircle2,
  Clock,
  Compass,
  Briefcase,
  Plus,
  Award
} from 'lucide-react';
import { useScience } from '../../context/ScienceContext';
import { useAuth } from '../../context/AuthContext';

export const StudentDashboard: React.FC = () => {
  const { transferredQuestion, measurements } = useScience();
  const { currentUser } = useAuth();
  const [activities,setActivities]=useState<any[]>([]);const [activityError,setActivityError]=useState('');const [activityLoading,setActivityLoading]=useState(true);
  const [activeCoreId, setActiveCoreId] = useState<string>('core-001');
  useEffect(()=>{fetch('/api/activities/catalog',{credentials:'include'}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Etkinlik kataloğu yüklenemedi.');setActivities(d.activities||[]);}).catch(e=>setActivityError(e.message)).finally(()=>setActivityLoading(false));},[]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">

      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 text-white p-6 sm:p-8 rounded-2xl shadow-lg relative overflow-hidden">
        <div className="relative z-10 max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-2 bg-emerald-700/60 backdrop-blur border border-emerald-500/40 px-3 py-1 rounded-full text-xs font-semibold text-emerald-200 mb-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>{currentUser?.grade_level||'Öğrenci'} • Araştırmacı {currentUser?.name||''}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Hoş Geldin! Bugün Doğayı Nasıl Keşfedeceğiz?
          </h1>
          <p className="text-sm text-emerald-100 leading-relaxed">
            Unutma: Etkinlik görevi tamamlayınca bitmez, yeni bir merak ve araştırma sorusu ürettiğinde devam eder!
          </p>

          <div className="pt-2 flex flex-wrap gap-2">
            <Link
              to="/student/history"
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-800 hover:bg-emerald-700 text-white font-extrabold text-xs rounded-xl transition-all shadow-md"
            >
              <Compass className="w-4 h-4 text-emerald-300" />
              <span>🔗 Bilimsel Kanıt Zincirimi İncele</span>
            </Link>

            <Link
              to="/student/report"
              className="inline-flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs rounded-xl transition-all shadow-md"
            >
              <Award className="w-4 h-4 text-slate-950" />
              <span>📜 Bilimsel Portfolyomu Görüntüle</span>
            </Link>

            <Link
              to="/student/certificate"
              className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs rounded-xl transition-all shadow-md"
            >
              <Award className="w-4 h-4 text-amber-200" />
              <span>🏅 Katılım Belgemi Görüntüle</span>
            </Link>

            <Link
              to="/student/reflection"
              className="inline-flex items-center gap-2 px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-xs rounded-xl transition-all shadow-md"
            >
              <Compass className="w-4 h-4 text-teal-200" />
              <span>📝 Günlük Yansıtma Formu</span>
            </Link>

            <Link
              to="/student/observation"
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs rounded-xl transition-all shadow-md"
            >
              <BarChart2 className="w-4 h-4 text-emerald-200" />
              <span>🌿 Doğa Gözlem & Ölçüm Formu</span>
            </Link>
          </div>
        </div>
        <TreeDeciduous className="absolute -right-8 -bottom-8 w-64 h-64 text-emerald-700/20 pointer-events-none" />
      </div>

      {/* CRITICAL FEATURE: "Bugünün sorusu → yarının araştırması" Card */}
      {transferredQuestion && (
        <div className="nature-card p-6 border-l-8 border-l-amber-500 bg-amber-50/60 shadow-md">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-amber-800 font-bold text-xs uppercase tracking-wider">
                <HelpCircle className="w-4 h-4 text-amber-600" />
                <span>Bugünün Sorusu → Yarının Araştırması (Dünden Devreden Merak)</span>
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                "{transferredQuestion.question_text}"
              </h2>
              <div className="flex items-center gap-3 text-xs text-slate-600">
                <span className="flex items-center gap-1 font-medium text-emerald-700 bg-emerald-100/80 px-2.5 py-0.5 rounded-md">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Öğretmen Onaylı (Rubrik Puanı: {transferredQuestion.teacher_score || 4}/4)
                </span>
                <span className="flex items-center gap-1 text-slate-500">
                  <Clock className="w-3.5 h-3.5" />
                  1. Gün Sonunda Türetildi & Onaylandı
                </span>
              </div>
            </div>

            <Link
              to="/student/flow/act-102"
              className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-md hover:shadow-lg flex items-center gap-2 shrink-0"
            >
              <span>Bu Soruyu Araştırmaya Başla</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      )}

      {/* 5 BEŞ BİLİMSEL ÇEKİRDEK */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Beş Bilimsel Çekirdek</h2>
            <p className="text-xs text-slate-500">Araştırmak istediğin doğa alanını seç:</p>
          </div>

          <Link
            to="/student/observation"
            className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition-colors shadow-sm flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Yeni Saha Ölçümü Ekle</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">

          <button
            onClick={() => setActiveCoreId('core-001')}
            className={`p-4 rounded-xl text-left transition-all border ${
              activeCoreId === 'core-001'
                ? 'bg-emerald-900 text-white border-emerald-900 shadow-lg scale-[1.02]'
                : 'nature-card hover:border-emerald-400'
            }`}
          >
            <div className={`p-2.5 rounded-lg w-fit mb-3 ${activeCoreId === 'core-001' ? 'bg-emerald-800 text-emerald-200' : 'bg-emerald-100 text-emerald-800'}`}>
              <TreeDeciduous className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-sm mb-1">1. Benim Ağacım</h3>
            <p className={`text-xs leading-snug ${activeCoreId === 'core-001' ? 'text-emerald-200' : 'text-slate-500'}`}>
              Gövde çevresi, boy tahmini, gölge takibi.
            </p>
          </button>

          <button
            onClick={() => setActiveCoreId('core-002')}
            className={`p-4 rounded-xl text-left transition-all border ${
              activeCoreId === 'core-002'
                ? 'bg-emerald-900 text-white border-emerald-900 shadow-lg scale-[1.02]'
                : 'nature-card hover:border-emerald-400'
            }`}
          >
            <div className={`p-2.5 rounded-lg w-fit mb-3 ${activeCoreId === 'core-002' ? 'bg-emerald-100 text-emerald-800' : 'bg-emerald-100 text-emerald-800'}`}>
              <Grid className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-sm mb-1">2. 1 m²'de Yaşam</h3>
            <p className="text-xs text-slate-500 leading-snug">
              Mikro alandaki biyoçeşitlilik sayımı.
            </p>
          </button>

          <button
            onClick={() => setActiveCoreId('core-003')}
            className={`p-4 rounded-xl text-left transition-all border ${
              activeCoreId === 'core-003'
                ? 'bg-emerald-900 text-white border-emerald-900 shadow-lg scale-[1.02]'
                : 'nature-card hover:border-emerald-400'
            }`}
          >
            <div className={`p-2.5 rounded-lg w-fit mb-3 ${activeCoreId === 'core-003' ? 'bg-amber-100 text-amber-800' : 'bg-amber-100 text-amber-800'}`}>
              <Mountain className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-sm mb-1">3. Toprağın Hafızası</h3>
            <p className="text-xs text-slate-500 leading-snug">
              Toprak nemi, pH ve doku testleri.
            </p>
          </button>

          <button
            onClick={() => setActiveCoreId('core-004')}
            className={`p-4 rounded-xl text-left transition-all border ${
              activeCoreId === 'core-004'
                ? 'bg-emerald-900 text-white border-emerald-900 shadow-lg scale-[1.02]'
                : 'nature-card hover:border-emerald-400'
            }`}
          >
            <div className={`p-2.5 rounded-lg w-fit mb-3 ${activeCoreId === 'core-004' ? 'bg-sky-100 text-sky-800' : 'bg-sky-100 text-sky-800'}`}>
              <Droplets className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-sm mb-1">4. Suyun Yolculuğu</h3>
            <p className="text-xs text-slate-500 leading-snug">
              Suyun süzülmesi, eğim ve akış.
            </p>
          </button>

          <button
            onClick={() => setActiveCoreId('core-005')}
            className={`p-4 rounded-xl text-left transition-all border ${
              activeCoreId === 'core-005'
                ? 'bg-emerald-900 text-white border-emerald-900 shadow-lg scale-[1.02]'
                : 'nature-card hover:border-emerald-400'
            }`}
          >
            <div className={`p-2.5 rounded-lg w-fit mb-3 ${activeCoreId === 'core-005' ? 'bg-yellow-100 text-yellow-800' : 'bg-yellow-100 text-yellow-800'}`}>
              <Sun className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-sm mb-1">5. Işığın İzinde</h3>
            <p className="text-xs text-slate-500 leading-snug">
              Işık, gölge ve buharlaşma dengesi.
            </p>
          </button>

        </div>
      </section>

      {/* Seçilen Çekirdeğe Ait Etkinlikler & Çantana Koy Bileşeni */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Etkinlik Kartı */}
        <div className="lg:col-span-2 space-y-4">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Compass className="w-5 h-5 text-emerald-700" />
            <span>Aktif Araştırma Etkinliği</span>
          </h3>

          {activityLoading&&<p>Etkinlikler yükleniyor…</p>}{activityError&&<p role="alert" className="text-red-700">{activityError}</p>}
          {activities.filter((act) => act.core_id===activeCoreId).map((act) => (
            <div key={act.id} className="nature-card p-6 space-y-4 border-l-4 border-l-emerald-600">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded uppercase">
                    1. GÜN • {act.code}
                  </span>
                  <h4 className="text-base font-bold text-slate-900 mt-1">{act.name}</h4>
                  <p className="text-xs text-slate-600 mt-1">{act.description}</p>
                </div>
                <Link
                  to={`/student/flow/${act.id}`}
                  className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 shrink-0"
                >
                  <span>Saha Araştırmasına Başla</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {/* Pedagojik Döngü Göstergesi */}
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-slate-700">Döngü Adımları:</span>
                <div className="flex flex-wrap gap-1 text-[10px] font-bold text-slate-600">
                  <span className="bg-emerald-200 text-emerald-900 px-1.5 py-0.5 rounded">1. KEŞFET</span>
                  <span>→</span>
                  <span className="bg-emerald-200 text-emerald-900 px-1.5 py-0.5 rounded">2. SOR</span>
                  <span>→</span>
                  <span className="bg-emerald-200 text-emerald-900 px-1.5 py-0.5 rounded">3. TAHMİN ET</span>
                  <span>→</span>
                  <span className="bg-emerald-200 text-emerald-900 px-1.5 py-0.5 rounded">4. ÖLÇ</span>
                  <span>→</span>
                  <span className="bg-amber-200 text-amber-900 px-1.5 py-0.5 rounded">5. YENİ SORU</span>
                </div>
              </div>
            </div>
          ))}
          {!activityLoading&&!activityError&&!activities.some(act=>act.core_id===activeCoreId)&&<p className="rounded-lg bg-white p-4 text-sm text-slate-600">Bu öğrenme alanında etkinlik bulunamadı.</p>}
        </div>

        {/* 🎒 "Etkinliğe Gelirken Yanında Getirmeyi Unutma!" Çantası */}
        <div className="nature-card p-5 space-y-4 bg-emerald-50/50 border-emerald-200">
          <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
            <Briefcase className="w-5 h-5 text-emerald-700" />
            <span>🎒 Etkinliğe Gelirken Çantana Koy!</span>
          </div>

          <p className="text-xs text-slate-600">
            Saha araştırmasına çıkmadan önce şu araç gereçlerin yanında olduğundan emin ol:
          </p>

          <ul className="space-y-2 text-xs">
            <li className="flex items-center gap-2 bg-white p-2 rounded-lg border border-emerald-100 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span className="font-semibold text-slate-800">Şerit Mezura (1.5m - 5m)</span>
            </li>
            <li className="flex items-center gap-2 bg-white p-2 rounded-lg border border-emerald-100 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span className="font-semibold text-slate-800">Toprak & Hava Termometresi</span>
            </li>
            <li className="flex items-center gap-2 bg-white p-2 rounded-lg border border-emerald-100 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span className="font-semibold text-slate-800">Doğa Gözlem Defteri ve Kalem</span>
            </li>
            <li className="flex items-center gap-2 bg-white p-2 rounded-lg border border-emerald-100 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span className="font-semibold text-slate-800">Fotoğraf Çekim Cihazı / Tablet</span>
            </li>
          </ul>
        </div>

      </div>

      {/* Son Ölçümler Özet Tablosu */}
      <section className="nature-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
            <BarChart2 className="w-5 h-5 text-emerald-700" />
            <span>Canlı Ölçüm Veri Akışı ({measurements.length} Kayıt)</span>
          </h3>
          <span className="text-xs text-slate-500">Saha Ölçüm Verileri</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
          {measurements.slice(0, 4).map((m) => (
            <div key={m.id} className="bg-slate-50 p-3 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 font-medium block uppercase">{m.variable_name}</span>
              <span className="text-xl font-black text-emerald-800">{m.value} {m.unit}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Add Measurement Modal */}

    </div>
  );
};
