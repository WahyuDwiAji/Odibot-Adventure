export type UiLanguage = 'id' | 'en';
export type TextScaleMode = 'normal' | 'large';

export interface AppSettings {
  sfxVolume: number; // 0..1
  bgmVolume: number; // 0..1
  bgmEnabled: boolean;
  textScale: TextScaleMode;
  reducedMotion: boolean;
  uiLanguage: UiLanguage;
  colorblindMode: boolean;
  ttsEnabled: boolean;
}

const STORAGE_KEY = 'odibot_settings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  sfxVolume: 0.85,
  bgmVolume: 0.3,
  bgmEnabled: true,
  textScale: 'normal',
  reducedMotion: false,
  uiLanguage: 'id',
  colorblindMode: false,
  ttsEnabled: false,
};

export function loadAppSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return DEFAULT_SETTINGS;
    return {
      sfxVolume:
        typeof parsed.sfxVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.sfxVolume))
          : DEFAULT_SETTINGS.sfxVolume,
      bgmVolume:
        typeof parsed.bgmVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.bgmVolume))
          : DEFAULT_SETTINGS.bgmVolume,
      bgmEnabled:
        typeof parsed.bgmEnabled === 'boolean'
          ? parsed.bgmEnabled
          : DEFAULT_SETTINGS.bgmEnabled,
      textScale: parsed.textScale === 'large' ? 'large' : 'normal',
      reducedMotion: Boolean(parsed.reducedMotion),
      uiLanguage: parsed.uiLanguage === 'en' ? 'en' : 'id',
      colorblindMode: Boolean(parsed.colorblindMode),
      ttsEnabled: Boolean(parsed.ttsEnabled),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveAppSettings(next: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
  applyDomAccessibilitySettings(next);
}

export function applyDomAccessibilitySettings(settings: AppSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('odibot-text-lg', settings.textScale === 'large');
  root.classList.toggle('odibot-reduced-motion', settings.reducedMotion);
  root.classList.toggle('odibot-colorblind', settings.colorblindMode);
}
