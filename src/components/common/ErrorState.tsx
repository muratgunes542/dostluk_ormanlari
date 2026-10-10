import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Bir Hata Oluştu',
  message = 'Veriler yüklenirken bir sorun meydana geldi. Lütfen tekrar deneyiniz.',
  onRetry
}) => (
  <div className="nature-card p-6 text-center max-w-md mx-auto my-8 border-rose-200 bg-rose-50/50">
    <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto mb-3" />
    <h3 className="text-base font-bold text-slate-800 mb-1">{title}</h3>
    <p className="text-xs text-slate-600 mb-4">{message}</p>
    {onRetry && (
      <button
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold transition-colors shadow-sm"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span>Yeniden Deneyin</span>
      </button>
    )}
  </div>
);
