import React, { useState } from 'react';
import { Download, ShieldCheck, FileSpreadsheet, FileJson, Info, Database } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useScience } from '../../context/ScienceContext';
import { MOCK_SCHOOLS } from '../../services/mockDataService';
import {
  collectResearchData,
  buildDataDictionaryCSV,
  buildMetadataJSON,
  generateRecordsCSV,
  downloadFile
} from '../../services/exportService';

export const AdminDataExportPage: React.FC = () => {
  const { currentUser } = useAuth();
  const { questions, observations, measurements, rubricScores, mapPoints, reflections, instructorObservations } = useScience();

  const [exportMessage, setSavedSuccess] = useState<string | null>(null);

  if (!currentUser || currentUser.role !== 'ADMIN') {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 nature-card bg-white border border-rose-200 rounded-2xl shadow-md text-center space-y-4">
        <div className="w-12 h-12 bg-rose-100 text-rose-800 rounded-full flex items-center justify-center mx-auto">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Erişim Reddedildi</h2>
        <p className="text-xs text-slate-600">
          Bu sayfaya yalnızca ADMIN yetkisine sahip yöneticiler erişebilir. DEMO_VIEWER ve öğrenciler veri dışa aktaramaz.
        </p>
      </div>
    );
  }

  // Collect Anonymized Data (Respects User RLS/Role Boundary)
  const { records } = collectResearchData(
    currentUser,
    questions,
    observations,
    measurements,
    rubricScores,
    mapPoints,
    MOCK_SCHOOLS,
    reflections,
    instructorObservations
  );

  // Filter ONLY Analysis Eligible Records (data_status === 'REAL' && analysis_eligible === true)
  const eligibleRecords = records.filter(r => r.data_status === 'REAL' && r.analysis_eligible);
  const metadata = buildMetadataJSON(records, currentUser.role);

  // Export 1: research_data_analysis_eligible.csv
  const handleDownloadEligibleCSV = () => {
    const csvContent = generateRecordsCSV(eligibleRecords);
    downloadFile(csvContent, 'research_data_analysis_eligible.csv', 'text/csv;charset=utf-8;');
    setSavedSuccess('📥 research_data_analysis_eligible.csv başarıyla indirildi!');
    setTimeout(() => setSavedSuccess(null), 3000);
  };

  // Export 2: research_data_audit.csv
  const handleDownloadAuditCSV = () => {
    const csvContent = generateRecordsCSV(records);
    downloadFile(csvContent, 'research_data_audit.csv', 'text/csv;charset=utf-8;');
    setSavedSuccess('📥 research_data_audit.csv (Denetim Görünümü) başarıyla indirildi!');
    setTimeout(() => setSavedSuccess(null), 3000);
  };

  // Export 3: data_dictionary.csv
  const handleDownloadDictionaryCSV = () => {
    const dictionaryCSV = buildDataDictionaryCSV();
    downloadFile(dictionaryCSV, 'data_dictionary.csv', 'text/csv;charset=utf-8;');
    setSavedSuccess('📥 data_dictionary.csv Veri Sözlüğü başarıyla indirildi!');
    setTimeout(() => setSavedSuccess(null), 3000);
  };

  // Export 4: research_metadata.json
  const handleDownloadMetadataJSON = () => {
    const jsonContent = JSON.stringify(metadata, null, 2);
    downloadFile(jsonContent, 'research_metadata.json', 'application/json;charset=utf-8;');
    setSavedSuccess('📥 research_metadata.json Metadata dosyası başarıyla indirildi!');
    setTimeout(() => setSavedSuccess(null), 3000);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-rose-950 to-slate-900 text-white p-6 sm:p-8 rounded-2xl shadow-lg flex items-center justify-between">
        <div>
          <span className="bg-rose-900/80 text-rose-200 border border-rose-500/40 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
            Yönetici Portalı • TÜBİTAK 4004 & Akademik Araştırma Veri Paketi
          </span>
          <h1 className="text-2xl sm:text-3xl font-black mt-2">
            Anonimleştirilmiş Araştırma Veri Dışa Aktarımı
          </h1>
          <p className="text-xs text-rose-100 mt-1 max-w-2xl">
            Tüm kişisel veriler (PII) ve hassas sokak koordinatları temizlenmiş, izlenebilir ve veri statüsü açık 4 parçalı akademik veri paketi.
          </p>
        </div>
        <Database className="w-16 h-16 text-rose-300/20 hidden md:block" />
      </div>

      {/* PRIVACY DISCLAIMER BANNER */}
      <div className="nature-card p-5 bg-amber-50 border-amber-300 text-amber-950 space-y-2">
        <div className="flex items-center gap-2 font-bold text-xs uppercase tracking-wider text-amber-900">
          <ShieldCheck className="w-5 h-5 text-amber-700" />
          <span>Gizlilik ve Anonimleştirme Bildirimi</span>
        </div>
        <p className="text-xs leading-relaxed">
          Export paketi doğrudan tanımlayıcı kişisel verileri içermez; veri minimizasyonu ve anonimleştirme uygulanarak yeniden tanımlama riski azaltılmıştır. Bu paket bir araştırma sonucu değildir; platformda mevcut kayıtların anonimleştirilmiş veri çıktısıdır.
        </p>
      </div>

      {exportMessage && (
        <div className="p-4 bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold rounded-xl text-center shadow-sm">
          {exportMessage}
        </div>
      )}

      {/* 4 EXPORT DOWNLOAD BUTTONS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

        {/* Button 1: Eligible CSV */}
        <button
          onClick={handleDownloadEligibleCSV}
          className="nature-card p-5 bg-white border-emerald-300 hover:border-emerald-600 hover:shadow-md transition-all text-left space-y-3 cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <FileSpreadsheet className="w-6 h-6 text-emerald-700 group-hover:scale-110 transition-transform" />
            <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded uppercase">
              Yalnızca REAL
            </span>
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-900">1. Analize Elverişli Veri</h3>
            <p className="text-[11px] text-slate-500 mt-1">research_data_analysis_eligible.csv</p>
          </div>
          <span className="text-[11px] font-extrabold text-emerald-700 flex items-center gap-1">
            <Download className="w-3.5 h-3.5" /> İndir ({eligibleRecords.length} Kayıt)
          </span>
        </button>

        {/* Button 2: Audit CSV */}
        <button
          onClick={handleDownloadAuditCSV}
          className="nature-card p-5 bg-white border-amber-300 hover:border-amber-600 hover:shadow-md transition-all text-left space-y-3 cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <FileSpreadsheet className="w-6 h-6 text-amber-700 group-hover:scale-110 transition-transform" />
            <span className="text-[10px] font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded uppercase">
              Audit Görünümü
            </span>
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-900">2. Tüm Platform Kayıtları</h3>
            <p className="text-[11px] text-slate-500 mt-1">research_data_audit.csv</p>
          </div>
          <span className="text-[11px] font-extrabold text-amber-800 flex items-center gap-1">
            <Download className="w-3.5 h-3.5" /> İndir ({records.length} Kayıt)
          </span>
        </button>

        {/* Button 3: Data Dictionary CSV */}
        <button
          onClick={handleDownloadDictionaryCSV}
          className="nature-card p-5 bg-white border-sky-300 hover:border-sky-600 hover:shadow-md transition-all text-left space-y-3 cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <FileSpreadsheet className="w-6 h-6 text-sky-700 group-hover:scale-110 transition-transform" />
            <span className="text-[10px] font-bold bg-sky-100 text-sky-800 px-2 py-0.5 rounded uppercase">
              Veri Sözlüğü
            </span>
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-900">3. Veri Sözlüğü</h3>
            <p className="text-[11px] text-slate-500 mt-1">data_dictionary.csv</p>
          </div>
          <span className="text-[11px] font-extrabold text-sky-700 flex items-center gap-1">
            <Download className="w-3.5 h-3.5" /> İndir (14 Sütun)
          </span>
        </button>

        {/* Button 4: Metadata JSON */}
        <button
          onClick={handleDownloadMetadataJSON}
          className="nature-card p-5 bg-white border-slate-300 hover:border-slate-600 hover:shadow-md transition-all text-left space-y-3 cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <FileJson className="w-6 h-6 text-slate-700 group-hover:scale-110 transition-transform" />
            <span className="text-[10px] font-bold bg-slate-100 text-slate-800 px-2 py-0.5 rounded uppercase">
              JSON Metadata
            </span>
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-900">4. Proje Metadatarı</h3>
            <p className="text-[11px] text-slate-500 mt-1">research_metadata.json</p>
          </div>
          <span className="text-[11px] font-extrabold text-slate-700 flex items-center gap-1">
            <Download className="w-3.5 h-3.5" /> İndir (Proje Künyesi)
          </span>
        </button>

      </div>

      {/* ANONYMIZED RECORDS PREVIEW TABLE */}
      <div className="nature-card p-6 space-y-4">
        <div className="flex items-center justify-between border-b pb-3">
          <h2 className="font-bold text-base text-slate-900 flex items-center gap-2">
            <Info className="w-5 h-5 text-emerald-700" />
            <span>Anonimleştirilmiş Veri Paketi Önizleme Tablosu (14 Alan)</span>
          </h2>
          <span className="text-xs text-slate-500 font-semibold">
            {records.length} Kayıt Mevcut
          </span>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-slate-700 font-bold border-b">
              <tr>
                <th className="p-3">Katılımcı Kodu</th>
                <th className="p-3">Okul Kodu</th>
                <th className="p-3">Çekirdek</th>
                <th className="p-3">Gün</th>
                <th className="p-3">Değişken</th>
                <th className="p-3">Değer / Birim</th>
                <th className="p-3">Yöntem</th>
                <th className="p-3">Davranış Sıklığı</th>
                <th className="p-3">Sorgulama Rubrik</th>
                <th className="p-3">Veri Statüsü</th>
                <th className="p-3">Analize Elverişli Mi?</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {records.map((r, idx) => (
                <tr key={idx} className="hover:bg-slate-50 font-mono">
                  <td className="p-3 font-bold text-emerald-800">{r.participant_code}</td>
                  <td className="p-3 text-slate-700">{r.school_code}</td>
                  <td className="p-3 text-slate-800 font-sans font-bold">{r.core_code}</td>
                  <td className="p-3 text-slate-700 font-sans">{r.day_number}. Gün</td>
                  <td className="p-3 text-slate-800 font-sans font-semibold">{r.variable_name}</td>
                  <td className="p-3 font-extrabold text-slate-900">{r.value} {r.unit}</td>
                  <td className="p-3 text-slate-600 font-sans">{r.method}</td>
                  <td className="p-3 text-slate-700">{r.behavioral_frequency}</td>
                  <td className="p-3 font-bold text-emerald-700">{r.rubric_dim_inq_score || '4'} / 4</td>
                  <td className="p-3">
                    <span className="bg-amber-100 text-amber-900 text-[10px] font-bold px-2 py-0.5 rounded font-sans">
                      {r.data_status}
                    </span>
                  </td>
                  <td className="p-3">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded font-sans ${
                      r.analysis_eligible ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                    }`}>
                      {r.analysis_eligible ? 'EVET (REAL)' : 'HAYIR (DEMO)'}
                    </span>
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
