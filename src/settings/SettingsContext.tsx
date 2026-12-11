import React, { createContext, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import { loadKey, saveKey } from '../platform/storage';
import { lockOrientation, setSystemBars } from '../platform/native';

export type ThemeId = 'paper' | 'oat' | 'olive' | 'roast' | 'night';
export type FontId = 'archivo' | 'atkinson' | 'lexend' | 'space' | 'fredoka';
export type LayoutPref = 'auto' | 'simple' | 'full';
/** Easy = beginner screens; Pro = every variable. Same data underneath. */
export type AppMode = 'easy' | 'pro';

export interface Units {
  coffee: 'g' | 'oz';
  water: 'ml' | 'g' | 'oz';
  temp: 'c' | 'f';
  hardness: 'ppm' | 'dh' | 'gpg';
  flow: 'gs' | 'mls';
  grind: 'dial' | 'um';
  time: 'ms' | 's';
}

export interface AppSettings {
  mode: AppMode;
  theme: ThemeId;
  font: FontId;
  layout: LayoutPref;
  units: Units;
  /** Bell at the end of each step */
  stepBell: boolean;
  /** Warn before voice control uses mobile data */
  voiceDataWarning: boolean;
  /** Bottom bar shortcuts, in order (More is always added on the right). "tab:recipes", "method:espresso", "custom:<id>" */
  bottomBar: string[];
  /** The one-time "you can customise this bar" tip has been shown */
  seenBarTip: boolean;
}

export const MAX_SHORTCUTS = 4;
export const DEFAULT_BOTTOM_BAR = ['tab:brew', 'tab:recipes', 'tab:kopi', 'tab:beans'];

export const DEFAULT_SETTINGS: AppSettings = {
  mode: 'pro',
  theme: 'paper',
  font: 'archivo',
  layout: 'auto',
  units: { coffee: 'g', water: 'ml', temp: 'c', hardness: 'ppm', flow: 'gs', grind: 'dial', time: 'ms' },
  stepBell: true,
  voiceDataWarning: true,
  bottomBar: DEFAULT_BOTTOM_BAR,
  seenBarTip: false,
};

export const THEMES: { id: ThemeId; name: string; note: string; dark: boolean; swatch: [string, string] }[] = [
  { id: 'paper', name: 'Paper', note: 'White · default', dark: false, swatch: ['#FFFFFF', '#151515'] },
  { id: 'oat', name: 'Oat', note: 'Rich cream', dark: false, swatch: ['#F0E4CC', '#2A2119'] },
  { id: 'olive', name: 'Olive', note: 'Soft, calm green', dark: false, swatch: ['#D5D7B5', '#262A17'] },
  { id: 'roast', name: 'Roast', note: 'Deep espresso brown', dark: true, swatch: ['#2B1C12', '#F6EFE6'] },
  { id: 'night', name: 'Night', note: 'Black, high contrast', dark: true, swatch: ['#000000', '#FFFFFF'] },
];

export const FONTS: { id: FontId; name: string; note: string; family: string }[] = [
  { id: 'archivo', name: 'Archivo', note: 'Modern · default', family: "'Archivo Variable', sans-serif" },
  { id: 'atkinson', name: 'Atkinson', note: 'Easiest to read', family: "'Atkinson Hyperlegible', sans-serif" },
  { id: 'lexend', name: 'Lexend', note: 'Friendly, open', family: "'Lexend Variable', sans-serif" },
  { id: 'space', name: 'Space Grotesk', note: 'Quirky', family: "'Space Grotesk Variable', sans-serif" },
  { id: 'fredoka', name: 'Fredoka', note: 'Rounded, playful', family: "'Fredoka Variable', sans-serif" },
];

interface SettingsCtx {
  settings: AppSettings;
  setTheme: (t: ThemeId) => void;
  setFont: (f: FontId) => void;
  setLayout: (l: LayoutPref) => void;
  setMode: (m: AppMode) => void;
  setUnit: <K extends keyof Units>(key: K, value: Units[K]) => void;
  setFlag: (key: 'stepBell' | 'voiceDataWarning' | 'seenBarTip', value: boolean) => void;
  setBottomBar: (ids: string[]) => void;
  /** Restore settings from a backup (keeps anything the backup lacks). */
  replaceSettings: (saved: Partial<AppSettings>) => void;
  resetSettings: () => void;
}

const KEY = 'coffeeworks_settings_v1';

function merge(saved: Partial<AppSettings>): AppSettings {
  const bar = Array.isArray(saved.bottomBar) ? saved.bottomBar.filter((x) => typeof x === 'string').slice(0, MAX_SHORTCUTS) : [];
  return {
    ...DEFAULT_SETTINGS,
    ...saved,
    units: { ...DEFAULT_SETTINGS.units, ...(saved.units || {}) },
    bottomBar: bar.length ? bar : DEFAULT_BOTTOM_BAR,
  };
}
const Ctx = createContext<SettingsCtx | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<AppSettings>(() => merge(loadKey<Partial<AppSettings>>(KEY, {})));

  useEffect(() => {
    saveKey(KEY, JSON.stringify(settings));
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    root.dataset.font = settings.font;
    const dark = THEMES.find((t) => t.id === settings.theme)?.dark ?? false;
    setSystemBars(!dark);
  }, [settings]);

  // Keep simple / Keep full pin the device orientation; Follow tilt releases it.
  useEffect(() => {
    lockOrientation(settings.layout === 'simple' ? 'portrait' : settings.layout === 'full' ? 'landscape' : 'auto');
  }, [settings.layout]);

  const value = useMemo<SettingsCtx>(() => ({
    settings,
    setTheme: (theme) => setSettings((s) => ({ ...s, theme })),
    setFont: (font) => setSettings((s) => ({ ...s, font })),
    setLayout: (layout) => setSettings((s) => ({ ...s, layout })),
    setMode: (mode) => setSettings((s) => ({ ...s, mode })),
    setUnit: (key, value) => setSettings((s) => ({ ...s, units: { ...s.units, [key]: value } })),
    setFlag: (key, value) => setSettings((s) => ({ ...s, [key]: value })),
    replaceSettings: (saved) => setSettings(() => merge(saved)),
    setBottomBar: (ids) => setSettings((s) => ({ ...s, bottomBar: ids.slice(0, MAX_SHORTCUTS) })),
    resetSettings: () => setSettings((s) => ({ ...DEFAULT_SETTINGS, mode: s.mode, seenBarTip: s.seenBarTip })),
  }), [settings]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export const useSettings = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useSettings must be used within SettingsProvider');
  return c;
};
