import React, { useEffect, useState } from 'react';
import { Award, Play, RotateCcw, X } from 'lucide-react';
import { GameSnapshot } from '../types/game';

interface ModalsProps {
  snapshot: GameSnapshot;
  showHelp: boolean;
  onCloseHelp: () => void;
  onResume: () => void;
  onRestart: () => void;
  onBackToTitle: () => void;
  onSave: () => void;
}

export const Modals: React.FC<ModalsProps> = ({
  snapshot,
  showHelp,
  onCloseHelp,
  onResume,
  onRestart,
  onBackToTitle,
  onSave,
}) => {
  const [visibleToast, setVisibleToast] = useState<GameSnapshot['lastToast']>(null);

  useEffect(() => {
    if (!snapshot.lastToast) return;
    setVisibleToast(snapshot.lastToast);
    const timer = window.setTimeout(() => {
      setVisibleToast((cur) => (cur?.id === snapshot.lastToast?.id ? null : cur));
    }, 3800);
    return () => window.clearTimeout(timer);
  }, [snapshot.lastToast]);

  const builtFacilities = Object.values(snapshot.facilities).filter((lvl) => lvl > 0).length;

  return (
    <>
      {/* Non-intrusive top-center toast notification */}
      {visibleToast && snapshot.phase === 'playing' && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
          <div
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold shadow-xl border ${
              visibleToast.tone === 'good'
                ? 'bg-[#112819] text-emerald-200 border-emerald-400/50'
                : visibleToast.tone === 'warn'
                ? 'bg-[#2c1517] text-rose-200 border-rose-400/50'
                : 'bg-[#16232e] text-sky-100 border-sky-400/50'
            }`}
          >
            {visibleToast.text}
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {snapshot.phase === 'paused' && (
        <div className="fixed inset-0 z-40 bg-black/65 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#132217] border border-amber-400/45 rounded-2xl p-6 text-amber-50 shadow-2xl">
            <h2 className="text-xl font-extrabold text-amber-200 text-center">Permainan Dijeda</h2>
            <p className="text-xs text-emerald-200/80 text-center mt-1">
              Hari ke-{snapshot.stats.day} · Kas RT Rp {snapshot.stats.kasRT} · Level {snapshot.stats.level}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                onClick={onResume}
                className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Lanjutkan
              </button>
              <button
                onClick={() => {
                  onSave();
                  onResume();
                }}
                className="py-2.5 rounded-xl bg-[#1d3423] hover:bg-[#274630] text-amber-100 font-semibold text-sm border border-emerald-600/40 cursor-pointer"
              >
                Simpan Progres Sekarang
              </button>
              <button
                onClick={onRestart}
                className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#1d3423] hover:bg-[#274630] text-amber-100 font-semibold text-sm border border-emerald-600/40 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Ulang dari Hari 1
              </button>
              <button
                onClick={onBackToTitle}
                className="py-2 rounded-xl text-xs font-semibold text-emerald-300/80 hover:text-white cursor-pointer"
              >
                Kembali ke Layar Awal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Victory Modal (RT Teladan Nusantara) */}
      {snapshot.phase === 'victory' && (
        <div className="fixed inset-0 z-40 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#132217] border-2 border-amber-400 rounded-2xl p-6 text-amber-50 shadow-2xl text-center">
            <div className="w-14 h-14 mx-auto rounded-full bg-amber-500/20 border border-amber-400 flex items-center justify-center mb-3">
              <Award className="w-8 h-8 text-amber-300" />
            </div>
            <h2 className="text-2xl font-extrabold text-amber-200">RT 04 Teladan Nusantara!</h2>
            <p className="text-sm text-emerald-100/90 mt-2">
              Selamat, Pak RT! Kepemimpinan Anda berhasil memajukan Desa Sukamaju dalam {snapshot.stats.day} hari.
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2 bg-[#0d1911] p-3 rounded-xl border border-emerald-800/60 text-xs">
              <div>
                <div className="text-emerald-300/75">Fasilitas</div>
                <div className="text-base font-extrabold text-white tabular-nums">{builtFacilities}/6</div>
              </div>
              <div>
                <div className="text-emerald-300/75">Kerukunan</div>
                <div className="text-base font-extrabold text-pink-300 tabular-nums">{snapshot.stats.harmony}%</div>
              </div>
              <div>
                <div className="text-emerald-300/75">Kas RT</div>
                <div className="text-base font-extrabold text-amber-300 tabular-nums">Rp {snapshot.stats.kasRT}</div>
              </div>
            </div>
            <div className="mt-5 flex flex-col sm:flex-row gap-2.5 justify-center">
              <button
                onClick={onResume}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm cursor-pointer"
              >
                Lanjut Kelola Desa (Bebas)
              </button>
              <button
                onClick={onRestart}
                className="px-5 py-2.5 rounded-xl bg-[#1d3423] hover:bg-[#274630] text-amber-100 font-semibold text-sm border border-amber-400/40 cursor-pointer"
              >
                Main Ulang
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help / Guide Modal */}
      {showHelp && (
        <div className="fixed inset-0 z-40 bg-black/65 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#132217] border border-amber-400/45 rounded-2xl p-5 text-amber-50 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-extrabold text-amber-200">Panduan Ketua RT 04</h3>
              <button
                onClick={onCloseHelp}
                className="p-1 rounded-lg hover:bg-emerald-800/70 text-emerald-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <ul className="space-y-2 text-xs text-emerald-100/90 leading-relaxed">
              <li>
                <strong className="text-amber-300">Kontrol Kamera &amp; Jalan:</strong> Klik tanah untuk berjalan, klik bangunan/warga/lahan untuk memilih aksi. Seret mouse untuk memutar kamera, gulir untuk zoom, dan tekan <kbd className="px-1 py-0.5 bg-emerald-950 rounded">WASD</kbd> untuk menggeser pandangan.
              </li>
              <li>
                <strong className="text-amber-300">Kebutuhan Pak RT:</strong> Jaga Energi (tidur di Rumah Dinas), Kenyang (makan di Rumah / Warung Bu Siti), Sosial (ngobrol dengan warga), dan Semangat.
              </li>
              <li>
                <strong className="text-amber-300">Kas RT &amp; Kemajuan:</strong> Urus surat di Rumah Dinas, pimpin Musyawarah/Kerja Bakti di Balai RT, patroli kentongan di Pos Ronda, dan layani warga untuk menambah Kas &amp; XP.
              </li>
              <li>
                <strong className="text-amber-300">Bangun Fasilitas Desa:</strong> Gunakan tab <strong>Bangun RT</strong> atau klik lahan bertanda di desa untuk membangun Lampu Jalan, Bank Sampah, Posyandu, Kebun Gizi, Lapangan Voli, hingga Gapura!
              </li>
            </ul>
            <button
              onClick={onCloseHelp}
              className="mt-4 w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm cursor-pointer"
            >
              Siap Menjabat!
            </button>
          </div>
        </div>
      )}
    </>
  );
};
