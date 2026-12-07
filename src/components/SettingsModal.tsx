import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Languages,
  Music,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AppSettings,
  BgmStyle,
  loadAppSettings,
  saveAppSettings,
  TextScaleMode,
  UiLanguage,
  UiThemeMode,
} from '../utils/settings';
import { sounds } from '../utils/audio';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  isMuted: boolean;
  onToggleMute: () => void;
  onSettingsChanged: (next: AppSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isMuted,
  onToggleMute,
  onSettingsChanged,
  onClose,
}) => {
  const [settings, setSettings] = useState<AppSettings>(() => loadAppSettings());

  const updateSettings = (patch: Partial<AppSettings>) => {
    const next: AppSettings = { ...settings, ...patch };
    setSettings(next);
    saveAppSettings(next);
    sounds.setSfxVolume(next.sfxVolume);
    sounds.setBgmVolume(next.bgmVolume);
    sounds.setBgmEnabled(next.bgmEnabled);
    sounds.setBgmStyle(next.bgmStyle);
    onSettingsChanged(next);
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-5 bg-slate-950/90 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="game-panel relative w-full max-w-lg border border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden text-slate-100 flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/90 bg-slate-950/80 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/35 flex items-center justify-center text-cyan-400">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white font-display">
                Pengaturan Audio &amp; Aksesibilitas
              </h2>
              <p className="text-xs text-slate-400">
                Sesuaikan suara, musik latar, teks, dan aplikasi offline
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center"
            title="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Audio Section */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
                <Volume2 className="w-4 h-4" />
                <span>Audio &amp; Musik Latar (BGM)</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  sounds.playClick();
                  onToggleMute();
                }}
                className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-colors ${
                  isMuted
                    ? 'bg-rose-950/70 border-rose-500/50 text-rose-300'
                    : 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
                }`}
              >
                {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{isMuted ? 'Semua Suara Mati' : 'Audio Aktif'}</span>
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
              {/* SFX Volume */}
              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-medium">Volume Efek Suara (SFX)</span>
                  <span className="font-mono tabular-nums text-cyan-300">
                    {Math.round(settings.sfxVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.sfxVolume * 100)}
                  onChange={(e) =>
                    updateSettings({ sfxVolume: Number(e.target.value) / 100 })
                  }
                  onMouseUp={() => sounds.playCollect()}
                  onTouchEnd={() => sounds.playCollect()}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </label>

              {/* BGM Toggle & Volume */}
              <div className="pt-2 border-t border-slate-800/80 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-medium flex items-center gap-1.5">
                    <Music className="w-3.5 h-3.5 text-purple-400" />
                    <span>Musik Latar Adaptif (BGM)</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playClick();
                      updateSettings({ bgmEnabled: !settings.bgmEnabled });
                    }}
                    className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                      settings.bgmEnabled
                        ? 'bg-cyan-600 text-slate-950'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {settings.bgmEnabled ? 'Aktif' : 'Nonaktif'}
                  </button>
                </div>

                {settings.bgmEnabled && (
                  <div className="space-y-3 pt-1">
                    <label className="block space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">Volume Musik Latar</span>
                        <span className="font-mono tabular-nums text-purple-300">
                          {Math.round(settings.bgmVolume * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(settings.bgmVolume * 100)}
                        onChange={(e) =>
                          updateSettings({ bgmVolume: Number(e.target.value) / 100 })
                        }
                        className="w-full accent-purple-400 cursor-pointer"
                      />
                    </label>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-slate-800/60">
                      <div>
                        <div className="text-xs text-slate-300 font-medium">Gaya Musik Latar</div>
                        <div className="text-[11px] text-slate-400">
                          {settings.bgmStyle === 'CERIA'
                            ? 'Melodi ceria & bersemangat (Synth-Pop)'
                            : settings.bgmStyle === 'ARCADE'
                            ? 'Ritme retro seru & energik (Chiptune)'
                            : 'Irama lembut & fokus santai (Marimba)'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg shrink-0 self-start sm:self-auto">
                        {(
                          [
                            { id: 'CERIA', label: 'Ceria' },
                            { id: 'ARCADE', label: 'Arcade' },
                            { id: 'SANTAI', label: 'Santai' },
                          ] as { id: BgmStyle; label: string }[]
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              sounds.playClick();
                              updateSettings({ bgmStyle: opt.id });
                            }}
                            className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-semibold transition-all whitespace-nowrap ${
                              settings.bgmStyle === opt.id
                                ? 'bg-gradient-to-r from-purple-500 to-cyan-400 text-slate-950 shadow-[0_0_12px_rgba(168,85,247,0.35)]'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Display & Accessibility */}
          <div className="space-y-3">
            <span className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
              <Eye className="w-4 h-4" />
              <span>Tampilan &amp; Aksesibilitas</span>
            </span>

            <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-800/80">
                <div className="flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-slate-200 font-medium">Tema Tampilan Antarmuka</div>
                    <div className="text-slate-400">Pilih gaya Space Klasik atau Neon Modern</div>
                  </div>
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg shrink-0 self-start sm:self-auto">
                  {(
                    [
                      { id: 'classic', label: 'Space Klasik' },
                      { id: 'neon', label: 'Neon Modern' },
                    ] as { id: UiThemeMode; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        updateSettings({ uiTheme: opt.id });
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all whitespace-nowrap ${
                        settings.uiTheme === opt.id
                          ? opt.id === 'neon'
                            ? 'bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 shadow-[0_0_12px_rgba(34,211,238,0.45)]'
                            : 'bg-cyan-600 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-slate-200 font-medium">Ukuran Teks Antarmuka</div>
                  <div className="text-slate-400">Perbesar teks untuk kenyamanan membaca</div>
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg shrink-0">
                  {(['normal', 'large'] as TextScaleMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        updateSettings({ textScale: mode });
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                        settings.textScale === mode
                          ? 'bg-cyan-600 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {mode === 'normal' ? 'Normal' : 'Besar'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                <div>
                  <div className="text-slate-200 font-medium">Kurangi Efek Gerak (Reduced Motion)</div>
                  <div className="text-slate-400">Menenangkan animasi latar bagi mata sensitif</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    updateSettings({ reducedMotion: !settings.reducedMotion });
                  }}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                    settings.reducedMotion
                      ? 'bg-cyan-600 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {settings.reducedMotion ? 'Aktif' : 'Mati'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                <div>
                  <div className="text-slate-200 font-medium">Mode Ramah Buta Warna (Dual-Coding)</div>
                  <div className="text-slate-400">Menampilkan simbol &amp; pola geometris khusus di atas ubin warna</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    updateSettings({ colorblindMode: !settings.colorblindMode });
                  }}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                    settings.colorblindMode
                      ? 'bg-cyan-600 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {settings.colorblindMode ? 'Aktif' : 'Mati'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                <div>
                  <div className="text-slate-200 font-medium">Pembaca Teks Suara (Text-to-Speech)</div>
                  <div className="text-slate-400">Menampilkan tombol baca suara untuk misi, konsep, dan kuis</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    updateSettings({ ttsEnabled: !settings.ttsEnabled });
                  }}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                    settings.ttsEnabled
                      ? 'bg-cyan-600 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {settings.ttsEnabled ? 'Aktif' : 'Mati'}
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                <div className="flex items-center gap-2">
                  <Languages className="w-4 h-4 text-amber-400 shrink-0" />
                  <div>
                    <div className="text-slate-200 font-medium">Bahasa Label Utama</div>
                    <div className="text-slate-400">Tampilkan label navigasi ID atau EN</div>
                  </div>
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg shrink-0">
                  {(['id', 'en'] as UiLanguage[]).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        updateSettings({ uiLanguage: lang });
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold transition-colors ${
                        settings.uiLanguage === lang
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {lang.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* PWA / Offline App Status */}
          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-emerald-900/40 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-emerald-300">
                  Aplikasi Siap Offline (PWA)
                </div>
                <div className="text-slate-400">
                  Aset inti di-cache otomatis agar misi dapat dijalankan tanpa internet.
                </div>
              </div>
            </div>
            <PWAInstallButton />
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-950/90 flex justify-end shrink-0">
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            className="min-h-[42px] px-6 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold text-xs transition-colors"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
};
