import React from 'react';
import { Users, ArrowLeftRight, CheckCircle2, Globe, Building2 } from 'lucide-react';
import { MOCK_SISTER_SCHOOL_COMPARISONS, MOCK_SCHOOLS } from '../../services/mockDataService';

export const SisterSchoolsPage: React.FC = () => {
  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">

      {/* Header */}
      <div className="border-b pb-4 space-y-2">
        <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
          <Users className="w-7 h-7 text-emerald-700" />
          <span>🤝 Kardeş Okullar Karşılaştırmalı Bilimsel Veri Modülü</span>
        </h1>
        <p className="text-xs text-slate-600 max-w-3xl">
          <strong>Temel Prensip:</strong> Same question + similar method + different environment = Comparative Scientific Data!
        </p>
      </div>

      {/* Schools Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {MOCK_SCHOOLS.map((school) => (
          <div key={school.id} className="nature-card p-6 border-t-4 border-t-emerald-800 space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded uppercase">
                  {school.city} • {school.country}
                </span>
                <h3 className="font-bold text-base text-slate-900 mt-1">{school.name}</h3>
              </div>
              <Building2 className="w-6 h-6 text-emerald-700" />
            </div>

            <div className="bg-slate-50 p-3 rounded-xl border text-xs space-y-1 text-slate-700">
              <p><strong>Ekolojik Bölge:</strong> {school.ecological_region}</p>
              <p><strong>Koordinat:</strong> {school.latitude} N, {school.longitude} E</p>
            </div>
          </div>
        ))}
      </div>

      {/* Comparative Data Table Card */}
      <div className="nature-card p-6 space-y-4">
        <div className="flex items-center justify-between border-b pb-3">
          <h2 className="font-bold text-base text-slate-900 flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-emerald-700" />
            <span>Karşılaştırmalı Veri Eşleşmeleri</span>
          </h2>
          <span className="text-xs text-slate-500 font-semibold">1 Karşılaştırma Mevcut</span>
        </div>

        {MOCK_SISTER_SCHOOL_COMPARISONS.map((comp) => (
          <div key={comp.id} className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-3 py-1 rounded-full">
                Değişken: {comp.variable}
              </span>
              <span className="text-xs text-slate-500">Ortak Araştırma Yöntemi Uyumlu</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <span className="text-[10px] font-bold text-slate-500 uppercase block">{comp.source_school_name}</span>
                <span className="text-xl font-black text-emerald-800 block mt-1">{comp.source_value}</span>
              </div>

              <div className="bg-white p-4 rounded-xl border border-slate-200">
                <span className="text-[10px] font-bold text-slate-500 uppercase block">{comp.target_school_name}</span>
                <span className="text-xl font-black text-sky-800 block mt-1">{comp.target_value}</span>
              </div>
            </div>

            <div className="bg-amber-50 p-3 rounded-xl border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong>Öğrenci Yorum Notu:</strong> {comp.notes}
              </div>
            </div>
          </div>
        ))}
      </div>

    </div>
  );
};
