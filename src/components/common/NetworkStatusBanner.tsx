import React, { useState, useEffect } from 'react';
import { WifiOff, Info } from 'lucide-react';

export const NetworkStatusBanner: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="bg-slate-900 text-amber-300 px-4 py-2 text-xs font-semibold flex items-center justify-between border-b border-amber-500/40 shadow-sm print:hidden">
      <div className="max-w-7xl mx-auto w-full flex items-center justify-center gap-2 text-center">
        <WifiOff className="w-4 h-4 text-amber-400 shrink-0 animate-pulse" />
        <span>
          📡 <strong>ÇEVRİMDİŞİ SAHA MODU</strong> — İnternet bağlantınız bulunmuyor. Ölçüm verileriniz cihazınızın yerel belleğinde beklemektedir.
          <span className="text-amber-200/80 italic text-[11px] ml-1">
            (Arka plan sunucu senkronizasyonu yapılmamıştır; verileriniz cihazınızda korunmaktadır.)
          </span>
        </span>
      </div>
    </div>
  );
};
