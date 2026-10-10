import React, { useState } from 'react';
import { X, Plus, AlertCircle, Compass, Loader2, CheckCircle2, Image as ImageIcon } from 'lucide-react';
import { useScience } from '../../context/ScienceContext';

interface AddMeasurementModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export type LocationSource = 'REAL_GPS' | 'SCHOOL_DEFAULT' | 'UNAVAILABLE';

export const AddMeasurementModal: React.FC<AddMeasurementModalProps> = ({ isOpen, onClose }) => {
  const { addMeasurementAndMapPoint } = useScience();

  const [title, setTitle] = useState<string>('Saha Ölçüm İstasyonu');
  const [layerType, setLayerType] = useState<'TREE' | 'QUADRAT' | 'SOIL' | 'WATER' | 'LIGHT'>('SOIL');
  const [variableName, setVariableName] = useState<string>('Toprak Nemi');
  const [value, setValue] = useState<string>('34');
  const [unit, setUnit] = useState<string>('%');
  const [method, setMethod] = useState<string>('Dijital Toprak Probu Ölçümü');
  const [latitude, setLatitude] = useState<string>('39.9336');
  const [longitude, setLongitude] = useState<string>('32.8595');
  const [coreId, setCoreId] = useState<string>('core-003');
  const [photoUrl, setPhotoUrl] = useState<string>('');

  // Location Source State (REAL_GPS vs SCHOOL_DEFAULT)
  const [locationSource, setLocationSource] = useState<LocationSource>('SCHOOL_DEFAULT');
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [locateSuccess, setLocateSuccess] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  if (!isOpen) return null;

  // Form Reset
  const handleResetForm = () => {
    setTitle('Saha Ölçüm İstasyonu');
    setVariableName('Toprak Nemi');
    setValue('34');
    setUnit('%');
    setMethod('Dijital Toprak Probu Ölçümü');
    setLatitude('39.9336');
    setLongitude('32.8595');
    setLocationSource('SCHOOL_DEFAULT');
    setPhotoUrl('');
    setValidationError(null);
  };

  const handleClose = () => {
    handleResetForm();
    onClose();
  };

  // Real-time Browser Geolocation API Call
  const handleGetGPSLocation = () => {
    setValidationError(null);
    setLocateSuccess(false);

    if (!navigator.geolocation) {
      setValidationError('Tarayıcınız GPS konum servislerini desteklemiyor. Okul varsayılan konumu kullanılıyor.');
      setLocationSource('SCHOOL_DEFAULT');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude.toFixed(6);
        const lng = position.coords.longitude.toFixed(6);
        setLatitude(lat);
        setLongitude(lng);
        setLocationSource('REAL_GPS');
        setIsLocating(false);
        setLocateSuccess(true);
        setTimeout(() => setLocateSuccess(false), 3000);
      },
      (error) => {
        setIsLocating(false);
        setLocationSource('SCHOOL_DEFAULT');
        if (error.code === error.PERMISSION_DENIED) {
          setValidationError('Konum izni verilmedi. Varsayılan Okul Konumu kullanılıyor.');
        } else {
          setValidationError('GPS konumu alınamadı. Varsayılan Okul Konumu kullanılıyor.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  };

  // FIND-01 Fix: URL Text Input validation
  const handlePhotoUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setPhotoUrl(val);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    // Validation 1: Numeric Value Check
    const numValue = parseFloat(value);
    if (isNaN(numValue)) {
      setValidationError('Geçersiz sayısal değer. Lütfen geçerli bir sayı giriniz.');
      return;
    }

    // Validation 2: Missing Unit or Method
    if (!unit.trim() || !method.trim()) {
      setValidationError('Ölçüm birimi ve ölçüm yöntemi boş bırakılamaz.');
      return;
    }

    // Validation 3: Coordinates Check
    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);
    if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      setValidationError('Geçersiz coğrafi koordinat değerleri. Enlem -90/90, boylam -180/180 arasında olmalıdır.');
      return;
    }

    // Validation 4: URL Format check if provided
    if (photoUrl && !photoUrl.startsWith('http://') && !photoUrl.startsWith('https://')) {
      setValidationError('Görsel adresi geçerli bir URL olmalıdır (http:// veya https://).');
      return;
    }

    addMeasurementAndMapPoint(
      title,
      layerType,
      lat,
      lng,
      variableName,
      numValue,
      unit,
      method,
      coreId,
      'act-101'
    );
    handleClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-4 nature-card relative animate-fadeIn">

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b pb-3">
          <div className="flex items-center gap-2 text-emerald-900 font-bold text-base">
            <Plus className="w-5 h-5 text-emerald-700" />
            <span>Yeni Saha Ölçümü ve Harita İstasyonu Ekle</span>
          </div>
          <button onClick={handleClose} className="p-1 hover:bg-slate-100 rounded-lg text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Validation Error Alert */}
        {validationError && (
          <div className="p-3 bg-rose-100 border border-rose-300 text-rose-900 text-xs font-bold rounded-xl flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Locate Success Alert */}
        {locateSuccess && (
          <div className="p-3 bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold rounded-xl flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>📍 Gerçek zamanlı GPS konumunuz alındı (Kaynak: REAL_GPS).</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">

          <div>
            <label className="block font-bold text-slate-700 mb-1">İstasyon Başlığı</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full p-2.5 border rounded-lg outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Harita Katmanı</label>
              <select
                value={layerType}
                onChange={(e) => {
                  const val = e.target.value as any;
                  setLayerType(val);
                  if (val === 'TREE') setCoreId('core-001');
                  if (val === 'QUADRAT') setCoreId('core-002');
                  if (val === 'SOIL') setCoreId('core-003');
                  if (val === 'WATER') setCoreId('core-004');
                  if (val === 'LIGHT') setCoreId('core-005');
                }}
                className="w-full p-2.5 border rounded-lg outline-none focus:ring-2 focus:ring-emerald-600 bg-white"
              >
                <option value="TREE">🌳 Ağaç Katmanı</option>
                <option value="QUADRAT">🌱 1 m² Quadrat</option>
                <option value="SOIL">🏔️ Toprak Katmanı</option>
                <option value="WATER">💧 Su Katmanı</option>
                <option value="LIGHT">☀️ Işık Katmanı</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Değişken Adı</label>
              <input
                type="text"
                value={variableName}
                onChange={(e) => setVariableName(e.target.value)}
                required
                className="w-full p-2.5 border rounded-lg outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Ölçülen Sayısal Değer</label>
              <input
                type="number"
                step="0.01"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                required
                className="w-full p-2.5 border rounded-lg outline-none focus:ring-2 focus:ring-emerald-600 font-extrabold text-emerald-800"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Birim (Örn: %, cm, °C, m)</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                required
                className="w-full p-2.5 border rounded-lg outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Ölçüm Yöntemi / Kullanılan Araç</label>
            <input
              type="text"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              required
              className="w-full p-2.5 border rounded-lg outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1 flex items-center justify-between">
              <span className="flex items-center gap-1">
                <ImageIcon className="w-3.5 h-3.5 text-slate-500" /> Fotoğraf URL Metni
              </span>
              <span className="text-[10px] text-slate-500 italic">URL Metni Doğrulaması</span>
            </label>
            <input
              type="url"
              value={photoUrl}
              onChange={handlePhotoUrlChange}
              placeholder="https://..."
              className="w-full p-2.5 border rounded-lg outline-none focus:ring-2 focus:ring-emerald-600 text-xs"
            />
          </div>

          {/* GPS Location Source Distinction Banner */}
          <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-900 flex items-center gap-1.5">
                <Compass className="w-4 h-4 text-emerald-700" />
                <span>Konum Kaynağı: </span>
                <span className={`text-[10px] px-2 py-0.5 rounded font-extrabold ${
                  locationSource === 'REAL_GPS' ? 'bg-emerald-200 text-emerald-950' : 'bg-amber-200 text-amber-950'
                }`}>
                  {locationSource === 'REAL_GPS' ? '📍 GERÇEK SAHA GPS' : '🏫 OKUL VARSAYILAN KONUMU'}
                </span>
              </span>

              <button
                type="button"
                onClick={handleGetGPSLocation}
                disabled={isLocating}
                className="px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-[11px] font-bold transition-all shadow-xs flex items-center gap-1.5"
              >
                {isLocating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>GPS Alınıyor...</span>
                  </>
                ) : (
                  <>
                    <Compass className="w-3.5 h-3.5" />
                    <span>📍 GPS Konumumu Al</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block font-semibold text-slate-600 text-[10px] mb-0.5">Enlem (Latitude)</label>
                <input
                  type="text"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  required
                  className="w-full p-2 border rounded-lg outline-none text-slate-800 font-mono bg-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 text-[10px] mb-0.5">Boylam (Longitude)</label>
                <input
                  type="text"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  required
                  className="w-full p-2 border rounded-lg outline-none text-slate-800 font-mono bg-white"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2 border-t mt-4">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-lg border text-slate-600 hover:bg-slate-50 font-semibold"
            >
              İptal
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-lg transition-colors shadow-sm"
            >
              Ölçümü ve Harita Pinini Kaydet
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
