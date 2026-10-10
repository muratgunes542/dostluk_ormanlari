import React from 'react';
import { TreeDeciduous, Heart } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-emerald-950 text-emerald-200 border-t border-emerald-800/60 mt-16">
      <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="bg-emerald-800 p-2 rounded-lg">
              <TreeDeciduous className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <p className="font-bold text-white text-sm">DOSTLUK ORMANLARI PLATFORMU</p>
              <p className="text-xs text-emerald-400">“Ağacımız ortak, amacımız ortak, bilimimiz ortak.”</p>
            </div>
          </div>

          <div className="text-xs text-emerald-300 text-center md:text-right max-w-xl leading-relaxed bg-emerald-900/40 p-3 rounded-lg border border-emerald-800/40">
            Dostluk Ormanları, öğrencilerin doğa hakkında hazır bilgi edinmelerinden çok, doğayı gözlemleyerek, soru sorarak, ölçerek, deneyerek, veri toplayarak, karşılaştırarak, haritalayarak ve yeni araştırma soruları üreterek bilimsel bilgi oluşturmalarını destekleyen öğrenci merkezli bir doğa-bilim eğitim modelidir.
          </div>
        </div>

        <div className="mt-8 pt-4 border-t border-emerald-900 flex flex-col sm:flex-row items-center justify-between text-[11px] text-emerald-400 gap-2">
          <p>© 2026 Dostluk Ormanları Projesi. Tüm hakları saklıdır.</p>
          <div className="flex items-center gap-1">
            <span>Geleceğin Bilim İnsanları İçin Sevgiyle Geliştirildi</span>
            <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500 inline" />
          </div>
        </div>
      </div>
    </footer>
  );
};
