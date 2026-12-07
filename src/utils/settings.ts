export type UiLanguage = 'id' | 'en';
export type TextScaleMode = 'normal' | 'large';
export type UiThemeMode = 'classic' | 'neon';
export type BgmStyle = 'CERIA' | 'ARCADE' | 'SANTAI';

export interface AppSettings {
  sfxVolume: number; // 0..1
  bgmVolume: number; // 0..1
  bgmEnabled: boolean;
  bgmStyle: BgmStyle;
  textScale: TextScaleMode;
  reducedMotion: boolean;
  uiLanguage: UiLanguage;
  uiTheme: UiThemeMode;
  colorblindMode: boolean;
  ttsEnabled: boolean;
}

const STORAGE_KEY = 'odibot_settings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  sfxVolume: 0.85,
  bgmVolume: 0.45,
  bgmEnabled: true,
  bgmStyle: 'CERIA',
  textScale: 'normal',
  reducedMotion: false,
  uiLanguage: 'id',
  uiTheme: 'neon',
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
      bgmStyle:
        parsed.bgmStyle === 'ARCADE' || parsed.bgmStyle === 'SANTAI'
          ? parsed.bgmStyle
          : 'CERIA',
      textScale: parsed.textScale === 'large' ? 'large' : 'normal',
      reducedMotion: Boolean(parsed.reducedMotion),
      uiLanguage: parsed.uiLanguage === 'en' ? 'en' : 'id',
      uiTheme: parsed.uiTheme === 'classic' ? 'classic' : 'neon',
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
  root.classList.toggle('odibot-theme-neon', settings.uiTheme === 'neon');
}
