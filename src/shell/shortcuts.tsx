import React from 'react';
import { Bean, BookOpen, Coffee, Droplets, FlaskConical, History, Settings, Timer, Wrench } from 'lucide-react';
import { useCoffee } from '../context/CoffeeContext';
import { CoffeeCategory } from '../types/coffee';
import { MODES, ALL_MODES } from '../brew/modes';
import type { Tab } from './AppShell';

/**
 * Bottom bar shortcuts. Stored in settings as strings:
 *   "tab:<section>"      a section, e.g. tab:recipes
 *   "method:<category>"  Brew straight into a method's main recipe
 *   "custom:<methodId>"  Brew straight into one of the user's own methods
 */
export type ShortcutKind = 'section' | 'method';

export interface Shortcut {
  id: string;
  kind: ShortcutKind;
  label: string;
  /** Longer name for Settings ("Brew · Espresso") */
  full: string;
  icon?: React.ElementType;
  /** Method colour square (Tailwind bg class) */
  swatch?: string;
  tab?: Tab;
  category?: CoffeeCategory;
  methodId?: string;
}

export const SECTION_SHORTCUTS: { tab: Tab; label: string; icon: React.ElementType }[] = [
  { tab: 'brew', label: 'Brew', icon: Timer },
  { tab: 'recipes', label: 'Recipes', icon: BookOpen },
  { tab: 'drinks', label: 'Drink Lab', icon: FlaskConical },
  { tab: 'kopi', label: 'Kopi', icon: Coffee },
  { tab: 'beans', label: 'Beans', icon: Bean },
  { tab: 'gear', label: 'Gear', icon: Wrench },
  { tab: 'water', label: 'Water', icon: Droplets },
  { tab: 'history', label: 'History', icon: History },
  { tab: 'settings', label: 'Settings', icon: Settings },
];

/** Every shortcut the user can put on the bar right now. */
export function useShortcutOptions(): Shortcut[] {
  const { recipes, customMethods } = useCoffee();
  const sections: Shortcut[] = SECTION_SHORTCUTS.map((s) => ({
    id: `tab:${s.tab}`, kind: 'section', label: s.label, full: s.tab === 'kopi' ? 'Kopi calculator' : s.label, icon: s.icon, tab: s.tab,
  }));
  const hasOthers = recipes.some((r) => r.category === 'other');
  const methods: Shortcut[] = ALL_MODES.filter((c) => c !== 'other' || hasOthers).map((c) => ({
    id: `method:${c}`, kind: 'method', label: MODES[c].label, full: `Brew · ${MODES[c].label}`, swatch: MODES[c].bg, category: c,
  }));
  // The user's own methods, once they have a recipe to brew
  const own: Shortcut[] = customMethods.filter((m) => recipes.some((r) => r.methodId === m.id)).map((m) => ({
    id: `custom:${m.id}`, kind: 'method', label: m.name, full: `Brew · ${m.parent === 'other' ? m.name : `${MODES[m.parent].label} · ${m.name}`}`,
    swatch: MODES[m.parent].bg, category: m.parent, methodId: m.id,
  }));
  return [...sections, ...methods, ...own];
}

/** The saved bar, with anything no longer available (a deleted method) left out. */
export function useBarShortcuts(ids: string[]): Shortcut[] {
  const options = useShortcutOptions();
  return ids.map((id) => options.find((o) => o.id === id)).filter((x): x is Shortcut => !!x);
}

/** Small icon for a shortcut: a section icon, or the method's colour square. */
export const ShortcutIcon: React.FC<{ s: Shortcut; on?: boolean; size?: number }> = ({ s, on, size = 20 }) => {
  if (s.icon) {
    const Icon = s.icon;
    return <Icon style={{ width: size, height: size }} strokeWidth={on ? 2.4 : 1.8} aria-hidden />;
  }
  const box = Math.round(size * 0.8);
  return <i className={`block ${s.swatch} ${on ? 'outline outline-2 outline-offset-2 outline-ink' : ''}`} style={{ width: box, height: box }} aria-hidden />;
};
