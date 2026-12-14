import React, { useEffect, useState } from 'react';
import { DemoGuide } from '../common/DemoGuide';
import { Compass, BarChart2, MapPin, Save, Printer, Trash2 } from 'lucide-react';
import { useScience } from '../../context/ScienceContext';
import { useAuth } from '../../context/AuthContext';

export const NatureObservationForm: React.FC = () => {
  const { addMeasurementAndMapPoint, measurements, deleteMeasurement } = useScience();
  const { currentUser } = useAuth();

  const [activities, setActivities] = useState<any[]>([]);
  const [participants, setParticipants] = useState<any[]>([]);
  const [studentId, setStudentId] = useState('');
  const [loadError, setLoadError] = useState('');
  const [activityId, setActivityId] = useState<string>('');
  const [coreId, setCoreId] = useState<string>('');
  const [stationTitle, setStationTitle] = useState<string>('');
  const [layerType, setLayerType] = useState<'TREE' | 'QUADRAT' | 'SOIL' | 'WATER' | 'LIGHT'>('TREE');
  const [latitude, setLatitude] = useState<number | ''>('');
  const [longitude, setLongitude] = useState<number | ''>('');

  // Quantitative Measurement
  const [variableName, setVariableName] = useState<string>('');
  const [value, setValue] = useState<number | ''>('');
  const [unit, setUnit] = useState<string>('');
  const [method, setMethod] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => { const requests=[fetch('/api/activities/catalog',{credentials:'include'})];if(currentUser?.role==='TEACHER'||currentUser?.role==='ADMIN')requests.push(fetch('/api/research/participants',{credentials:'include'}));Promise.all(requests).then(async responses=>{if(responses.some(r=>!r.ok))throw new Error('Etkinlik veya katılımcı listesi yüklenemedi.');const activityData=await responses[0].json();setActivities(activityData.activities||[]);if(responses[1]){const participantData=await responses[1].json();setParticipants(participantData.students||[]);}}).catch(e=>setLoadError(e.message)); }, [currentUser?.role]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!variableName.trim() || value === '' || !Number.isFinite(value) || !activityId || !coreId || latitude === '' || longitude === '' || !Number.isFinite(latitude) || !Number.isFinite(longitude) || isSubmitting || ((currentUser?.role==='TEACHER'||currentUser?.role==='ADMIN')&&!studentId)) return;

    setIsSubmitting(true);
    const ok = await addMeasurementAndMapPoint(
      stationTitle,
      layerType,
      latitude,
      longitude,
      variableName,
      value,
      unit,
      method,
      coreId,
      activityId,
      studentId
    );
    setIsSubmitting(false);

    if (ok) {
      setSuccessMessage('🌱 Doğa gözlem ve nicel ölçüm verisi başarıyla kaydedildi!');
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
            <Compass className="w-6 h-6 text-emerald-700" />
            <span>🌿 Doğa Gözlem ve Keşif Formu</span>
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Saha istasyonundaki nitel gözlemlerini ve nicel ölçüm verilerini kaydet.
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
              Saha Veri Toplama Aracı
            </span>
            <h2 className="text-lg font-bold text-slate-900 mt-1">Gözlem ve Nicel Ölçüm Kaydı</h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={activityId}
              onChange={(e) => { const selected=activities.find(a=>a.id===e.target.value); setActivityId(e.target.value); setCoreId(selected?.core_id||''); }}
              className="bg-slate-50 text-xs font-bold text-slate-800 px-3 py-1.5 rounded-lg border border-slate-300 outline-none cursor-pointer"
            >
              <option value="">Etkinlik seçin</option>
              {activities.map(a => (
                <option key={a.id} value={a.id}>{a.code}</option>
              ))}
            </select>

            <select
              value={coreId}
              onChange={(e) => setCoreId(e.target.value)}
              className="bg-slate-50 text-xs font-bold text-slate-800 px-3 py-1.5 rounded-lg border border-slate-300 outline-none cursor-pointer"
            >
              {[...new Map(activities.filter(a=>a.core_id).map(a=>[a.core_id,a])).values()].map((a:any) => (
                <option key={a.core_id} value={a.core_id}>{a.core_name||a.core_id}</option>
              ))}
            </select>
          </div>
          {loadError&&<p role="alert" className="text-red-700">{loadError}</p>}
        </div>
        {(currentUser?.role==='TEACHER'||currentUser?.role==='ADMIN')&&<label className="block text-xs font-semibold">Anonim katılımcı<select required className="mt-1 block rounded border p-2" value={studentId} onChange={e=>setStudentId(e.target.value)}><option value="">Katılımcı kodu seçin</option>{participants.map(p=><option key={p.id} value={p.id}>{p.participant_code||'Kod tanımlanmamış'} · {p.grade_level}</option>)}</select></label>}

        {/* Section 1: Station / Qualitative Info */}
        <div className="space-y-4">
          <h3 className="text-xs font-bold text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-rose-600" />
            <span>1. Saha İstasyonu ve Nitel Gözlem Bilgileri</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700">İstasyon / Nokta Adı:</label>
              <input
                type="text"
                value={stationTitle}
                onChange={(e) => setStationTitle(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-emerald-600"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Harita Katman Türü:</label>
              <select
                value={layerType}
                onChange={(e) => setLayerType(e.target.value as any)}
                className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-emerald-600 bg-white"
              >
                <option value="TREE">Ağaç / Flora (TREE)</option>
                <option value="QUADRAT">1 m² Kare / Biyoçeşitlilik (QUADRAT)</option>
                <option value="SOIL">Toprak Profili (SOIL)</option>
                <option value="WATER">Su / Akış (WATER)</option>
                <option value="LIGHT">Işık / Gölge (LIGHT)</option>
              </select>
            </div>
            <div className="space-y-1"><label className="font-semibold text-slate-700">Enlem:</label><input type="number" step="any" value={latitude} onChange={e=>setLatitude(e.target.value===''?'':Number(e.target.value))} className="w-full rounded-xl border border-slate-300 p-2.5" required /></div>
            <div className="space-y-1"><label className="font-semibold text-slate-700">Boylam:</label><input type="number" step="any" value={longitude} onChange={e=>setLongitude(e.target.value===''?'':Number(e.target.value))} className="w-full rounded-xl border border-slate-300 p-2.5" required /></div>
          </div>
        </div>

        {/* Section 2: Quantitative Measurements */}
        <div className="space-y-4 pt-2 border-t">
          <h3 className="text-xs font-bold text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
            <BarChart2 className="w-4 h-4 text-emerald-700" />
            <span>2. Nicel Ölçüm Verileri (Değişken, Değer ve Birim)</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <div className="space-y-1 sm:col-span-2">
              <label className="font-semibold text-slate-700">Değişken Adı:</label>
              <input
                type="text"
                value={variableName}
                onChange={(e) => setVariableName(e.target.value)}
                placeholder="Örn. Gövde Çevresi, Toprak Nemi"
                className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-emerald-600"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Sayısal Değer:</label>
              <input
                type="number"
                step="any"
                value={value}
                onChange={(e) => setValue(e.target.value === '' ? '' : parseFloat(e.target.value))}
                className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-emerald-600 font-bold text-emerald-800"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700">Birim:</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="cm, m, %, °C, vb."
                className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-emerald-600"
                required
              />
            </div>

            <div className="space-y-1 sm:col-span-4">
              <label className="font-semibold text-slate-700">Ölçüm Yöntemi / Kullanılan Araç:</label>
              <input
                type="text"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                placeholder="Örn. Mezura ile yerden 1.3m yükseklikten çevre ölçümü"
                className="w-full p-2.5 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-emerald-600"
                required
              />
            </div>
          </div>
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
            <span>{isSubmitting ? 'Kaydediliyor...' : 'Saha Gözlemini ve Ölçümü Kaydet'}</span>
          </button>
        </div>
      </form>

      {/* Existing Measurements Table */}
      <div className="nature-card p-6 space-y-4 print:hidden">
        <h3 className="font-bold text-sm text-slate-900 border-b pb-2 flex items-center justify-between">
          <span>📊 Kayıtlı Saha Ölçümleri ({measurements.length})</span>
          <span className="text-xs text-slate-500">Güncel Oturum Kayıtları</span>
        </h3>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-slate-700 font-bold border-b">
              <tr>
                <th className="p-3">Değişken</th>
                <th className="p-3">Değer</th>
                <th className="p-3">Birim</th>
                <th className="p-3">Yöntem</th>
                <th className="p-3 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {measurements.map(m => (
                <tr key={m.id} className="hover:bg-slate-50">
                  <td className="p-3 font-semibold text-slate-800">{m.variable_name}</td>
                  <td className="p-3 font-black text-emerald-800">{m.value}</td>
                  <td className="p-3 text-slate-600">{m.unit}</td>
                  <td className="p-3 text-slate-500">{m.method}</td>
                  <td className="p-3 text-right">
                    <button
                      onClick={() => deleteMeasurement(m.id)}
                      className="p-1.5 bg-rose-100 text-rose-700 hover:bg-rose-200 rounded-lg transition-colors cursor-pointer"
                      title="Ölçümü Sil"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
