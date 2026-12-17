import React, { useEffect } from 'react';
import { Play, RotateCcw } from 'lucide-react';

interface TitleScreenProps {
  hasSave: boolean;
  onStartNew: () => void;
  onContinue: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSave,
  onStartNew,
  onContinue,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        if (hasSave) {
          onContinue();
        } else {
          onStartNew();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasSave, onContinue, onStartNew]);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Subtle top-bottom vignette without backdrop-filter */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(14,24,17,0.58) 0%, rgba(14,24,17,0.08) 38%, rgba(14,24,17,0.18) 65%, rgba(12,20,14,0.88) 100%)',
        }}
      />

      {/* Top calm space with bespoke inline SVG title lockup */}
      <div className="relative z-10 pt-8 px-8 flex flex-col items-center text-center">
        <svg
          width="420"
          height="136"
          viewBox="0 0 420 136"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="max-w-[90vw] drop-shadow-lg"
          aria-label="Pak RT Desa Sukamaju 3D"
        >
          {/* Joglo Roof Silhouette + Sims Plumbob Crest */}
          <path
            d="M210 6L222 24L210 42L198 24L210 6Z"
            fill="#22C55E"
            stroke="#FEF08A"
            strokeWidth="2.2"
          />
          <path
            d="M210 6L222 24L210 28L198 24L210 6Z"
            fill="#86EFAC"
            fillOpacity="0.45"
          />
          <path
            d="M148 56L210 38L272 56"
            stroke="#FBBF24"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x="210"
            y="88"
            textAnchor="middle"
            fill="#FEF9C3"
            fontSize="40"
            fontWeight="800"
            letterSpacing="2"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            PAK RT 04
          </text>
          <rect x="86" y="102" width="248" height="24" rx="4" fill="#14532D" stroke="#F59E0B" strokeWidth="1.5" />
          <text
            x="210"
            y="118"
            textAnchor="middle"
            fill="#FDE68A"
            fontSize="12"
            fontWeight="700"
            letterSpacing="3"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            DESA SUKAMAJU · SIMULASI 3D
          </text>
        </svg>
      </div>

      {/* Bottom CTA & single flat control-hint line */}
      <div className="relative z-10 pb-10 px-6 flex flex-col items-center gap-4 pointer-events-auto">
        <p className="text-amber-100/90 text-sm md:text-base max-w-lg text-center font-medium">
          Pimpin warga RT 04, jaga stamina &amp; kerukunan, dan bangun desa menjadi RT Teladan Nusantara.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {hasSave && (
            <button
              onClick={onContinue}
              className="flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-bold text-base shadow-lg border border-emerald-300/40 transition-transform cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              Lanjutkan Menjabat
            </button>
          )}
          <button
            onClick={onStartNew}
            className={`flex items-center gap-2.5 px-7 py-3.5 rounded-xl font-bold text-base shadow-lg transition-transform active:scale-[0.98] cursor-pointer ${
              hasSave
                ? 'bg-[#1a2c20] hover:bg-[#233b2b] text-amber-100 border border-amber-400/40'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-300/40'
            }`}
          >
            {hasSave ? <RotateCcw className="w-4 h-4" /> : <Play className="w-5 h-5 fill-current" />}
            {hasSave ? 'Mulai Desa Baru' : 'Mulai Menjabat'}
          </button>
        </div>

        <div className="text-xs text-emerald-100/75 tracking-wide text-center">
          Klik Kiri Pilih/Jalan · Seret Putar Kamera · Gulir Zoom · WASD Geser · Spasi Jeda
        </div>
      </div>
    </div>
  );
};
