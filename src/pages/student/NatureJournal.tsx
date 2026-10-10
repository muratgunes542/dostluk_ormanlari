import React from 'react';
import { BookOpen, Calendar, Camera, MapPin, TreeDeciduous } from 'lucide-react';
import { MOCK_OBSERVATIONS, MOCK_MEASUREMENTS } from '../../services/mockDataService';

export const NatureJournal: React.FC = () => {
  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="border-b pb-4">
        <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
          <BookOpen className="w-7 h-7 text-emerald-700" />
          <span>📔 Dijital Doğa Defterim</span>
        </h1>
        <p className="text-xs text-slate-600 mt-1">
          Gözlemlerin, fotoğrafların, ölçümlerin ve bilimsel yansımalarının kronolojik akışı.
        </p>
      </div>

      <div className="space-y-6">
        {MOCK_OBSERVATIONS.map((obs) => (
          <div key={obs.id} className="nature-card p-6 border-l-4 border-l-emerald-800 space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500 border-b pb-3">
              <span className="flex items-center gap-1 font-bold text-slate-800">
                <Calendar className="w-4 h-4 text-emerald-700" />
                {new Date(obs.observed_at).toLocaleDateString('tr-TR')} - 10:00
              </span>
              <span className="flex items-center gap-1">
                <MapPin className="w-4 h-4 text-emerald-700" />
                Enlem: {obs.latitude}, Boylam: {obs.longitude}
              </span>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs uppercase">
                <TreeDeciduous className="w-4 h-4" />
                <span>Gözlem Kaydı: Ağaç DO-AG-001</span>
              </div>
              <p className="text-sm text-slate-800 font-medium leading-relaxed">
                {obs.observation_text}
              </p>
            </div>

            <div className="bg-slate-50 p-4 rounded-xl border space-y-2">
              <span className="text-xs font-bold text-slate-700 block">Bu Gözleme Ait Saha Ölçümleri:</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                {MOCK_MEASUREMENTS.map((m) => (
                  <div key={m.id} className="bg-white p-2.5 rounded-lg border text-center">
                    <span className="text-[10px] text-slate-500 block uppercase font-medium">{m.variable_name}</span>
                    <span className="text-sm font-black text-emerald-800">{m.value} {m.unit}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
