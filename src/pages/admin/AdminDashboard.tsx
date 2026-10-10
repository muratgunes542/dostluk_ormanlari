import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Shield, Users, Building2, HelpCircle, CheckCircle2, Award, Activity, Download, Compass, ShieldCheck } from 'lucide-react';
import { useScience } from '../../context/ScienceContext';
import { MOCK_SCHOOLS, MOCK_STUDENTS } from '../../services/mockDataService';
import { PilotChecklistModal } from '../../components/admin/PilotChecklistModal';

export const AdminDashboard: React.FC = () => {
  const { questions, observations, measurements } = useScience();
  const [isChecklistOpen, setIsChecklistOpen] = useState<boolean>(false);

  const transferredCount = questions.filter(q => q.transferred_to_next_research).length;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-rose-950 to-slate-900 text-white p-6 sm:p-8 rounded-2xl shadow-lg flex items-center justify-between">
        <div className="space-y-2">
          <span className="bg-rose-900/80 text-rose-200 border border-rose-500/40 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
            Yönetici Portalı • Proje Genel Göstergeleri
          </span>
          <h1 className="text-2xl sm:text-3xl font-black">
            Dostluk Ormanları Dijital Platform Yönetimi
          </h1>
          <p className="text-xs text-rose-100 max-w-2xl">
            Sistem genelindeki okullar, öğrenciler, öğretmen değerlendirmeleri ve harita veri istasyonlarının yönetimi.
          </p>

          <div className="pt-2 flex flex-wrap gap-2">
            <button
              onClick={() => setIsChecklistOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs rounded-xl transition-all shadow-md cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-amber-200" />
              <span>📋 Pilot GO / NO-GO Kabul ve Saha Kontrol Listesi</span>
            </button>

            <Link
              to="/admin/research-monitoring"
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white font-extrabold text-xs rounded-xl transition-all shadow-md"
            >
              <Compass className="w-4 h-4 text-emerald-300" />
              <span>🔬 Öğrenci Araştırma Süreç İzleme Paneli</span>
            </Link>

            <Link
              to="/admin/export"
              className="inline-flex items-center gap-2 px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white font-extrabold text-xs rounded-xl transition-all shadow-md"
            >
              <Download className="w-4 h-4 text-rose-200" />
              <span>📥 TÜBİTAK 4004 Anonim Veri Paketi Dışa Aktar</span>
            </Link>
          </div>
        </div>
        <Shield className="w-16 h-16 text-rose-300/20 hidden md:block" />
      </div>

      {/* CRITICAL PEDAGOGICAL WARNING BANNER FOR ADMIN */}
      <div className="nature-card p-5 bg-amber-50 border-amber-300 text-amber-950 space-y-2">
        <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider text-amber-800">
          <Award className="w-4 h-4 text-amber-600" />
          <span>Önemli Pedagojik Ölçüm Ayrımı</span>
        </div>
        <p className="text-xs leading-relaxed">
          Platformumuzda <strong>"Etkinlik Katılım Sayısı"</strong> nicel bir takip verisidir; <strong>"Öğrenme Kalitesi"</strong> ise öğretmenlerin 9 öğrenme boyutu üzerinden verdiği nitel rubrik puanlarıdır. Bu iki gösterge sistemde birbirinden ayrı tutulmaktadır.
        </p>
      </div>

      {/* Quantitative Indicators Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">

        <div className="nature-card p-4 space-y-1 bg-white border-slate-200">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[10px] font-bold uppercase">Okul Sayısı</span>
            <Building2 className="w-4 h-4 text-emerald-700" />
          </div>
          <span className="text-2xl font-black text-slate-900">{MOCK_SCHOOLS.length}</span>
        </div>

        <div className="nature-card p-4 space-y-1 bg-white border-slate-200">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[10px] font-bold uppercase">Aktif Öğrenci</span>
            <Users className="w-4 h-4 text-emerald-700" />
          </div>
          <span className="text-2xl font-black text-slate-900">{MOCK_STUDENTS.length}</span>
        </div>

        <div className="nature-card p-4 space-y-1 bg-white border-slate-200">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[10px] font-bold uppercase">Saha Gözlemi</span>
            <Activity className="w-4 h-4 text-emerald-700" />
          </div>
          <span className="text-2xl font-black text-slate-900">{observations.length}</span>
        </div>

        <div className="nature-card p-4 space-y-1 bg-white border-slate-200">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[10px] font-bold uppercase">Sayısal Ölçüm</span>
            <Activity className="w-4 h-4 text-emerald-700" />
          </div>
          <span className="text-2xl font-black text-slate-900">{measurements.length}</span>
        </div>

        <div className="nature-card p-4 space-y-1 bg-white border-slate-200">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[10px] font-bold uppercase">Toplam Soru</span>
            <HelpCircle className="w-4 h-4 text-amber-600" />
          </div>
          <span className="text-2xl font-black text-slate-900">{questions.length}</span>
        </div>

        <div className="nature-card p-4 space-y-1 bg-amber-50 border-amber-200">
          <div className="flex items-center justify-between text-amber-800">
            <span className="text-[10px] font-bold uppercase">Devreden Soru</span>
            <CheckCircle2 className="w-4 h-4 text-amber-600" />
          </div>
          <span className="text-2xl font-black text-amber-900">{transferredCount}</span>
        </div>

      </div>

      {/* Schools Management Overview */}
      <div className="nature-card p-6 space-y-4">
        <h2 className="font-bold text-base text-slate-900 flex items-center gap-2">
          <Building2 className="w-5 h-5 text-emerald-700" />
          <span>Sistemde Kayıtlı Pilot Okullar ve Veri Statüleri</span>
        </h2>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-slate-700 font-bold border-b">
              <tr>
                <th className="p-3">Okul Adı</th>
                <th className="p-3">Şehir / Ülke</th>
                <th className="p-3">Ekolojik Bölge</th>
                <th className="p-3">Koordinatlar</th>
                <th className="p-3">Veri Statüsü</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {MOCK_SCHOOLS.map((sch) => (
                <tr key={sch.id} className="hover:bg-slate-50">
                  <td className="p-3 font-bold text-slate-900">{sch.name}</td>
                  <td className="p-3 text-slate-700">{sch.city} / {sch.country}</td>
                  <td className="p-3 text-slate-600">{sch.ecological_region}</td>
                  <td className="p-3 text-slate-500 font-mono">{sch.latitude}, {sch.longitude}</td>
                  <td className="p-3">
                    <span className="bg-amber-100 text-amber-900 text-[10px] font-bold px-2 py-0.5 rounded">
                      {sch.data_status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pilot Checklist Modal */}
      <PilotChecklistModal isOpen={isChecklistOpen} onClose={() => setIsChecklistOpen(false)} />

    </div>
  );
};
