import React from 'react';
import { SearchX } from 'lucide-react';

interface EmptyStateProps {
  title?: string;
  message?: string;
  actionText?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title = 'Kayıt Bulunamadı',
  message = 'Henüz eklenmiş bir bilimsel veri veya gözlem kaydı bulunmuyor.',
  actionText,
  onAction
}) => (
  <div className="nature-card p-8 text-center max-w-md mx-auto my-6 bg-slate-50 border-dashed">
    <SearchX className="w-10 h-10 text-slate-400 mx-auto mb-3" />
    <h4 className="text-sm font-bold text-slate-700 mb-1">{title}</h4>
    <p className="text-xs text-slate-500 mb-4">{message}</p>
    {actionText && onAction && (
      <button
        onClick={onAction}
        className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
      >
        {actionText}
      </button>
    )}
  </div>
);
