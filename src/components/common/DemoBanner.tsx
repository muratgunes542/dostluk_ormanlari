import React,{useEffect,useState} from 'react';
import { FlaskConical } from 'lucide-react';

interface DemoBannerProps {
  dataStatus?: string;
}

export const DemoBanner: React.FC<DemoBannerProps> = ({ dataStatus = 'DEMO' }) => {
  const [visible,setVisible]=useState(true);
  useEffect(()=>{let active=true;fetch('/api/demo-status',{credentials:'include'}).then(r=>r.json()).then(s=>{if(active)setVisible(s.visible!==false)}).catch(()=>{});return()=>{active=false}},[]);
  if (dataStatus === 'REAL'||!visible) {
    return null;
  }

  return (
    <div className="bg-amber-500 text-slate-950 px-4 py-2 text-sm font-semibold flex items-center justify-between shadow-sm border-b border-amber-600">
      <div className="max-w-7xl mx-auto w-full flex items-center justify-center gap-2">
        <FlaskConical className="w-4 h-4 shrink-0 text-slate-900 animate-pulse" />
        <span>
          🧪 <strong>DEMO ORTAMI</strong> — Gösterilen veriler sentetiktir ve gerçek saha verisi değildir.
        </span>
      </div>
    </div>
  );
};
