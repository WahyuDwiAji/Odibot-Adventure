import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { sounds } from '../utils/audio';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          sounds.playClick();
          void install();
        }}
        className="flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-emerald-950/90 hover:bg-emerald-900 border border-emerald-500/45 text-xs font-semibold text-emerald-200 hover:text-white transition-colors whitespace-nowrap shrink-0"
        title="Pasang Odibot Adventure sebagai aplikasi offline (PWA)"
      >
        <Download className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            sounds.playClick();
            setShowIOSGuide(true);
          }}
          className="flex items-center justify-center gap-1.5 min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 text-xs font-semibold text-emerald-300 transition-colors whitespace-nowrap shrink-0"
          title="Panduan pasang Odibot ke Layar Utama iPhone/iPad"
        >
          <Smartphone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className={compact ? 'hidden sm:inline' : ''}>Pasang iOS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/90 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-700 p-5 shadow-2xl text-left">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-base font-bold text-white font-display">
                  Pasang di iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setShowIOSGuide(false);
                  }}
                  className="min-h-[36px] min-w-[36px] rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2 text-xs text-slate-300 leading-relaxed list-decimal list-inside">
                <li>
                  Ketuk tombol <strong className="text-cyan-300">Share</strong> di bilah Safari.
                </li>
                <li>
                  Gulir ke bawah lalu pilih{' '}
                  <strong className="text-cyan-300">Add to Home Screen</strong>.
                </li>
                <li>
                  Ketuk <strong className="text-emerald-300">Add</strong> untuk menjalankan Odibot secara offline.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  setShowIOSGuide(false);
                }}
                className="mt-4 w-full min-h-[42px] rounded-xl bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold text-xs transition-colors"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
