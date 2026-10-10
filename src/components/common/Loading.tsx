import React from 'react';
import { Loader2 } from 'lucide-react';

export const Loading: React.FC<{ message?: string }> = ({ message = 'Bilimsel veriler yükleniyor...' }) => (
  <div className="flex flex-col items-center justify-center p-12 text-center">
    <Loader2 className="w-8 h-8 text-emerald-600 animate-spin mb-3" />
    <p className="text-sm font-medium text-slate-600">{message}</p>
  </div>
);
