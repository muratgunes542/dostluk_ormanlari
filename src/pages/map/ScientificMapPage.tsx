import React, { useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  TreeDeciduous,
  Grid,
  Mountain,
  Droplets,
  Sun,
  Layers,
  MapPin,
  Filter,
  Compass,
  Loader2,
  Navigation
} from 'lucide-react';
import { useScience } from '../../context/ScienceContext';
import { MapPoint } from '../../types';

// Custom Leaflet Markers SVG icons
const createCustomIcon = (color: string, letter: string) => {
  return L.divIcon({
    className: 'custom-map-marker',
    html: `
      <div style="
        background-color: ${color};
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: 3px solid white;
        box-shadow: 0 2px 6px rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-weight: bold;
        font-size: 14px;
      ">
        ${letter}
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16]
  });
};

// Pulsing User Location Marker Icon
const userLocationIcon = L.divIcon({
  className: 'user-location-marker',
  html: `
    <div style="
      position: relative;
      width: 28px;
      height: 28px;
      background-color: #ef4444;
      border-radius: 50%;
      border: 3px solid white;
      box-shadow: 0 0 0 4px rgba(239, 68, 68, 0.4);
      animation: pulse 1.8s infinite;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-size: 12px;
      font-weight: bold;
    ">
      📍
    </div>
  `,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
  popupAnchor: [0, -14]
});

const treeIcon = createCustomIcon('#15803d', '🌳');
const quadratIcon = createCustomIcon('#047857', '🌱');
const soilIcon = createCustomIcon('#b45309', '🏔️');
const waterIcon = createCustomIcon('#0284c7', '💧');
const lightIcon = createCustomIcon('#eab308', '☀️');

// Leaflet Map Centering Controller Component
const MapFlyToController: React.FC<{ center: [number, number]; zoom: number }> = ({ center, zoom }) => {
  const map = useMap();
  React.useEffect(() => {
    map.flyTo(center, zoom, { duration: 1.5 });
  }, [center, zoom, map]);
  return null;
};

export const ScientificMapPage: React.FC = () => {
  const { mapPoints } = useScience();
  const [selectedLayer, setSelectedLayer] = useState<string>('ALL');
  const [activePoint, setActivePoint] = useState<MapPoint | null>(null);

  // Default Map Center (Ankara)
  const [mapCenter, setMapCenter] = useState<[number, number]>([39.9334, 32.8597]);
  const [mapZoom, setMapZoom] = useState<number>(16);

  // User Live GPS Location State
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const filteredPoints = selectedLayer === 'ALL'
    ? mapPoints
    : mapPoints.filter(p => p.layer_type === selectedLayer);

  // Real-time GPS Location Handler
  const handleFlyToUserLocation = () => {
    setLocationError(null);
    if (!navigator.geolocation) {
      setLocationError('Tarayıcınız GPS konum servislerini desteklemiyor.');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        setUserLocation([lat, lng]);
        setMapCenter([lat, lng]);
        setMapZoom(17);
        setIsLocating(false);
      },
      (error) => {
        setIsLocating(false);
        if (error.code === error.PERMISSION_DENIED) {
          setLocationError('Tarayıcı konum erişim izni vermedi. Varsayılan harita merkezi kullanılıyor.');
        } else {
          setLocationError('GPS konumu alınırken bir sorun oluştu.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
            <Layers className="w-7 h-7 text-emerald-700" />
            <span>🗺️ Katmanlı Bilimsel Saha Haritası</span>
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Okul bahçesinden ve sahadan toplanan ağaç, 1 m² quadrat, toprak, su ve ışık gözlem noktaları.
          </p>
        </div>

        {/* Toolbar: Live Location Button & Layer Selector */}
        <div className="flex flex-wrap items-center gap-2">

          <button
            onClick={handleFlyToUserLocation}
            disabled={isLocating}
            className="px-3.5 py-2 bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold rounded-xl transition-all shadow-sm flex items-center gap-1.5"
          >
            {isLocating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Konuma Odaklanılıyor...</span>
              </>
            ) : (
              <>
                <Navigation className="w-4 h-4 text-rose-200" />
                <span>📍 Anlık Konumuma Git</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2 bg-slate-100 p-1.5 rounded-xl border border-slate-200">
            <Filter className="w-4 h-4 text-slate-500 ml-2" />
            <select
              value={selectedLayer}
              onChange={(e) => setSelectedLayer(e.target.value)}
              className="bg-white text-xs font-bold text-slate-800 px-3 py-1.5 rounded-lg border border-slate-300 outline-none cursor-pointer"
            >
              <option value="ALL">🌐 Tüm Katmanlar ({mapPoints.length})</option>
              <option value="TREE">🌳 1. Ağaç Katmanı</option>
              <option value="QUADRAT">🌱 2. 1 m² Quadrat Katmanı</option>
              <option value="SOIL">🏔️ 3. Toprak Katmanı</option>
              <option value="WATER">💧 4. Su Katmanı</option>
              <option value="LIGHT">☀️ Işık Katmanı</option>
            </select>
          </div>

        </div>
      </div>

      {locationError && (
        <div className="p-3 bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold rounded-xl flex items-center gap-2">
          <Compass className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{locationError}</span>
        </div>
      )}

      {/* Map Legend Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2">
          <TreeDeciduous className="w-4 h-4 text-emerald-700" />
          <span className="font-bold text-emerald-900">Ağaç Katmanı</span>
        </div>
        <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-200 flex items-center gap-2">
          <Grid className="w-4 h-4 text-teal-700" />
          <span className="font-bold text-teal-900">1 m² Biyoçeşitlilik</span>
        </div>
        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2">
          <Mountain className="w-4 h-4 text-amber-700" />
          <span className="font-bold text-amber-900">Toprak Profili</span>
        </div>
        <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200 flex items-center gap-2">
          <Droplets className="w-4 h-4 text-sky-700" />
          <span className="font-bold text-sky-900">Su & Akış</span>
        </div>
        <div className="p-2.5 rounded-xl bg-yellow-50 border border-yellow-200 flex items-center gap-2">
          <Sun className="w-4 h-4 text-yellow-700" />
          <span className="font-bold text-yellow-900">Işık & Gölge</span>
        </div>
      </div>

      {/* Interactive Map Container */}
      <div className="nature-card overflow-hidden shadow-lg border-2 border-emerald-900/20 rounded-2xl relative h-[520px]">
        <MapContainer
          center={mapCenter}
          zoom={mapZoom}
          scrollWheelZoom={false}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapFlyToController center={mapCenter} zoom={mapZoom} />

          {/* User Live GPS Marker */}
          {userLocation && (
            <Marker position={userLocation} icon={userLocationIcon}>
              <Popup>
                <div className="p-2 text-center space-y-1">
                  <span className="font-extrabold text-xs text-rose-700 block">📍 Buradasınız / Anlık Konumunuz</span>
                  <p className="text-[10px] text-slate-600 font-mono">
                    Enlem: {userLocation[0].toFixed(6)} <br />
                    Boylam: {userLocation[1].toFixed(6)}
                  </p>
                </div>
              </Popup>
            </Marker>
          )}

          {filteredPoints.map((point) => {
            let markerIcon = treeIcon;
            if (point.layer_type === 'QUADRAT') markerIcon = quadratIcon;
            if (point.layer_type === 'SOIL') markerIcon = soilIcon;
            if (point.layer_type === 'WATER') markerIcon = waterIcon;
            if (point.layer_type === 'LIGHT') markerIcon = lightIcon;

            return (
              <Marker
                key={point.id}
                position={[point.latitude, point.longitude]}
                icon={markerIcon}
                eventHandlers={{
                  click: () => setActivePoint(point)
                }}
              >
                <Popup>
                  <div className="p-2 max-w-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded">
                        {point.layer_type} KATMANI
                      </span>
                      <span className="bg-amber-100 text-amber-900 text-[10px] font-bold px-1.5 py-0.5 rounded">
                        {point.data_status}
                      </span>
                    </div>
                    <h4 className="font-bold text-sm text-slate-900 leading-tight">{point.title}</h4>
                    <div className="text-xs text-slate-600 bg-slate-50 p-2 rounded border space-y-1">
                      <p className="text-[10px] text-slate-500 font-semibold">Etkinlik kiti: DO-ACT-01</p>
                      {Object.entries(point.details).map(([key, value]) => (
                        <div key={key} className="flex justify-between gap-2">
                          <span className="font-semibold capitalize">{key.replace('_', ' ')}:</span>
                          <span className="font-extrabold text-emerald-800">{String(value)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>

      {/* Selected Point Scientific Data Detail Drawer */}
      {activePoint && (
        <div className="nature-card p-5 border-l-4 border-l-emerald-700 bg-emerald-50/50 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-emerald-700" />
              <span>Seçili Harita İstasyonu Bilimsel Kaydı: {activePoint.title}</span>
            </h3>
            <span className="text-xs text-emerald-800 font-semibold">
              Enlem: {activePoint.latitude} • Boylam: {activePoint.longitude} • Veri Statüsü: {activePoint.data_status}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {Object.entries(activePoint.details).map(([k, v]) => (
              <div key={k} className="bg-white p-3 rounded-xl border border-emerald-100 shadow-2xs">
                <span className="text-[10px] text-slate-500 uppercase block font-semibold">{k.replace('_', ' ')}</span>
                <span className="text-sm font-extrabold text-emerald-900">{String(v)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
};
