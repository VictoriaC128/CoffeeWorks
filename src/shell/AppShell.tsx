import React, { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useCoffee } from '../context/CoffeeContext';
import { CoffeeCategory } from '../types/coffee';
import { MODES, ALL_MODES, lotFor } from '../brew/modes';
import { useLayout } from './LayoutContext';
import { onBack } from '../platform/native';
import { useSettings } from '../settings/SettingsContext';
import { Btn } from '../brew/ui';
import { Shortcut, ShortcutIcon, useBarShortcuts } from './shortcuts';

export type Tab = 'brew' | 'recipes' | 'drinks' | 'kopi' | 'beans' | 'gear' | 'water' | 'history' | 'settings';

interface Props {
  tab: Tab;
  onTab: (t: Tab) => void;
  /** Brewing method tapped: load that method's main recipe and go to Brew. */
  onDriver: (c: CoffeeCategory) => void;
  /** One of the user's own methods tapped on the bottom bar. */
  onMethod: (methodId: string) => void;
  /** The one-time bottom bar tip may show (setup is finished). */
  tipReady?: boolean;
  /** Tip's "Customise now": open Settings at the bottom bar section. */
  onCustomiseBar?: () => void;
  brewState: 'ready' | 'running' | 'tasting';
  children: React.ReactNode;
}

const NAV: { id: Tab; label: string }[] = [
  { id: 'brew', label: 'Brew' },
  { id: 'recipes', label: 'Recipes' },
  { id: 'drinks', label: 'Drink Lab' },
  { id: 'kopi', label: 'Kopi' },
  { id: 'beans', label: 'Beans' },
  { id: 'gear', label: 'Gear' },
  { id: 'water', label: 'Water' },
  { id: 'history', label: 'History' },
  { id: 'settings', label: 'Settings' },
];

function useCounts() {
  const { recipes, coffeeDrinks, beans, gearProfiles, waterProfiles, sessions } = useCoffee();
  return {
    recipes: recipes.length,
    drinks: coffeeDrinks.length,
    kopi: recipes.filter((r) => r.category === 'singaporean_kopi').length,
    beans: beans.length,
    gear: gearProfiles.length,
    water: waterProfiles.length,
    history: sessions.length,
  } as Partial<Record<Tab, number>>;
}

/** The six main methods, plus Others once the user has a recipe there. */
function useDrivers(): CoffeeCategory[] {
  const { recipes, userPreferences } = useCoffee();
  const hasOthers = recipes.some((r) => r.category === 'other');
  const fav = userPreferences.favouriteCategories || [];
  const rank = (c: CoffeeCategory) => (fav.includes(c) ? fav.indexOf(c) : fav.length + ALL_MODES.indexOf(c));
  // Favourites from first-start setup come first, in the order picked
  return ALL_MODES.filter((c) => c !== 'other' || hasOthers).sort((a, b) => rank(a) - rank(b));
}

function useActiveDriver(): CoffeeCategory | undefined {
  const { selectedRecipeForBrew } = useCoffee();
  return selectedRecipeForBrew?.category;
}

/* Full layout: left rail with sections and brewing methods */
const Rail: React.FC<Props> = ({ tab, onTab, onDriver, brewState }) => {
  const counts = useCounts();
  const active = useActiveDriver();
  const drivers = useDrivers();
  const { defaultRecipeLabel } = useDriverLabels();
  return (
    <aside className="w-[212px] shrink-0 border-r border-rule flex flex-col pt-safe pl-safe h-full overflow-y-auto scrollbar-none">
      <div className="px-5 pt-5 pb-4 border-b border-rule">
        <div className="font-black text-[20px] tracking-[-0.02em]" style={{ fontStretch: '112%' }}>CoffeeWorks</div>
        <div className="label-caps mt-1 !text-[10px]">Brew station</div>
      </div>
      <nav className="py-2 border-b border-rule" aria-label="Sections">
        {NAV.map((n) => {
          const on = tab === n.id;
          const note = n.id === 'brew' ? (brewState === 'running' ? 'running' : brewState === 'tasting' ? 'tasting' : '') : counts[n.id];
          return (
            <button
              key={n.id}
              onClick={() => onTab(n.id)}
              aria-current={on ? 'page' : undefined}
              className={`w-full flex items-center justify-between px-5 min-h-[44px] text-[15px] text-left ${on ? 'bg-ink text-paper font-bold' : 'font-medium hover:bg-tint'}`}
            >
              <span>{n.label}</span>
              {note !== undefined && note !== '' && <span className={`text-[11px] ${on ? 'opacity-70' : 'text-mute'}`}>{note}</span>}
            </button>
          );
        })}
      </nav>
      <div className="label-caps px-5 pt-4 pb-2 !text-[10.5px]">Brewing methods</div>
      {drivers.map((c) => (
        <button
          key={c}
          onClick={() => onDriver(c)}
          className={`grid grid-cols-[14px_1fr_auto] gap-2.5 items-center px-5 min-h-[40px] text-[13px] text-left ${active === c && tab === 'brew' ? 'bg-tint' : 'hover:bg-tint'}`}
        >
          <i className={`block w-3.5 h-3.5 ${MODES[c].bg}`} aria-hidden />
          <b className="font-semibold">{MODES[c].label}</b>
          <em className="not-italic text-[11px] text-mute">{defaultRecipeLabel(c)}</em>
        </button>
      ))}
    </aside>
  );
};

function useDriverLabels() {
  const { recipes, userPreferences } = useCoffee();
  return {
    defaultRecipeLabel: (c: CoffeeCategory) => {
      const id = userPreferences.defaultRecipePerCategory[c];
      const r = recipes.find((x) => x.id === id) || recipes.find((x) => x.category === c);
      return r ? lotFor(r, recipes) : '';
    },
  };
}

/* Compact layout: phone held sideways. Mode squares stay one tap away. */
const SlimRail: React.FC<Props & { onMenu: () => void }> = ({ onDriver, onMenu, tab }) => {
  const active = useActiveDriver();
  const drivers = useDrivers();
  return (
    <nav className="w-16 shrink-0 border-r border-rule flex flex-col pl-safe h-full" aria-label="Brewing modes">
      <div className="h-11 flex items-center justify-center font-black text-[13px] border-b border-rule" style={{ fontStretch: '112%' }}>CW</div>
      {drivers.map((c) => (
        <button
          key={c}
          onClick={() => onDriver(c)}
          className={`flex-1 max-h-[52px] min-h-[44px] flex flex-col items-center justify-center gap-1 text-[10px] font-bold ${active === c && tab === 'brew' ? 'bg-tint shadow-[inset_3px_0_0_rgb(var(--ink))]' : ''}`}
        >
          <i className={`block w-4 h-4 ${MODES[c].bg}`} aria-hidden />
          {MODES[c].short}
        </button>
      ))}
      <button onClick={onMenu} className="mt-auto h-12 border-t border-rule flex items-center justify-center" aria-label="All sections">
        <Menu className="w-5 h-5" />
      </button>
    </nav>
  );
};

/* Simple layout: bottom navigation bar. The user picks up to 4 shortcuts; More is always last. */
const BottomTabs: React.FC<Props & { onMore: () => void }> = ({ tab, onTab, onDriver, onMethod, onMore }) => {
  const { settings } = useSettings();
  const { selectedRecipeForBrew: sel } = useCoffee();
  const items = useBarShortcuts(settings.bottomBar);
  const hasCustom = (id?: string) => !!id && items.some((s) => s.methodId === id);
  const isOn = (s: Shortcut) => {
    if (tab !== 'brew') return s.tab === tab;
    if (s.methodId) return sel?.methodId === s.methodId;
    if (s.category) return sel?.category === s.category && !hasCustom(sel?.methodId);
    return false;
  };
  // Brew lights up only when no method shortcut already shows where you are
  const methodOn = items.some((s) => s.kind === 'method' && isOn(s));
  const on = (s: Shortcut) => (s.tab === 'brew' ? tab === 'brew' && !methodOn : isOn(s));
  const moreOn = !items.some(on);
  const tap = (s: Shortcut) => {
    if (s.methodId) onMethod(s.methodId);
    else if (s.category) onDriver(s.category);
    else if (s.tab) onTab(s.tab);
  };
  const cls = (active: boolean) =>
    `h-16 min-w-0 px-1 flex flex-col items-center justify-center gap-1 text-[12px] ${active ? 'text-ink font-bold shadow-[inset_0_3px_0_rgb(var(--ink))]' : 'text-mute font-semibold'}`;
  return (
    <nav className="shrink-0 border-t border-ink grid pb-safe bg-paper" style={{ gridTemplateColumns: `repeat(${items.length + 1}, minmax(0, 1fr))` }} aria-label="Shortcuts">
      {items.map((s) => {
        const active = on(s);
        return (
          <button key={s.id} onClick={() => tap(s)} aria-current={active ? 'page' : undefined} aria-label={s.full} className={cls(active)}>
            <ShortcutIcon s={s} on={active} />
            <span className="max-w-full truncate">{s.label}</span>
          </button>
        );
      })}
      <button onClick={onMore} aria-current={moreOn ? 'page' : undefined} className={cls(moreOn)} data-bar-more>
        <Menu className="w-5 h-5" strokeWidth={moreOn ? 2.4 : 1.8} />
        More
      </button>
    </nav>
  );
};

/* One-time tip pointing at the bottom bar */
const BarTip: React.FC<{ onDone: (customise: boolean) => void }> = ({ onDone }) => {
  useEffect(() => onBack(() => { onDone(false); return true; }), [onDone]);
  return (
    <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-labelledby="bar-tip-title">
      <button className="absolute inset-0 bg-scrim/40" aria-label="Close tip" onClick={() => onDone(false)} />
      <div className="absolute left-3 right-3 bg-paper border-2 border-ink p-4" style={{ bottom: 'calc(4rem + 14px + env(safe-area-inset-bottom))' }}>
        <h2 id="bar-tip-title" className="text-[18px] font-extrabold">Make this bar yours</h2>
        <p className="text-[14.5px] leading-snug mt-1">Pick the shortcuts on this bar and their order in <b>Settings → Bottom bar</b>. Add a section like History, or a brewing method like Espresso to brew it in one tap. More always stays on the right.</p>
        <div className="flex gap-2 mt-3">
          <Btn className="flex-1" onClick={() => onDone(false)}>Got it</Btn>
          <Btn variant="primary" className="flex-1" onClick={() => onDone(true)}>Customise now</Btn>
        </div>
        <span className="absolute -bottom-[11px] left-1/2 -translate-x-1/2 w-5 h-5 bg-paper border-r-2 border-b-2 border-ink rotate-45" aria-hidden />
      </div>
    </div>
  );
};

/* Sheet listing every section plus the brewing methods */
const MenuSheet: React.FC<Props & { onClose: () => void }> = ({ tab, onTab, onDriver, onClose }) => {
  const counts = useCounts();
  const drivers = useDrivers();
  useEffect(() => onBack(() => { onClose(); return true; }), [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label="All sections">
      <button className="absolute inset-0 bg-scrim/40" aria-label="Close" onClick={onClose} />
      <div className="relative bg-paper border-t-2 border-ink max-h-[85vh] overflow-y-auto pb-safe pl-safe pr-safe">
        <div className="flex items-center justify-between px-5 h-14 border-b border-rule">
          <b className="text-[17px]">CoffeeWorks</b>
          <button onClick={onClose} className="w-12 h-12 -mr-3 flex items-center justify-center" aria-label="Close"><X className="w-5 h-5" /></button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3">
          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => { onTab(n.id); onClose(); }}
              className={`flex items-center justify-between px-5 min-h-[52px] border-b border-rule text-[15px] text-left odd:border-r ${tab === n.id ? 'bg-ink text-paper font-bold' : 'font-medium'}`}
            >
              {n.label}
              {counts[n.id] !== undefined && <span className="text-[11px] opacity-60">{counts[n.id]}</span>}
            </button>
          ))}
        </div>
        <div className="label-caps px-5 pt-4 pb-2">Brewing methods</div>
        <div className="grid grid-cols-3 sm:grid-cols-6 border-t border-rule">
          {drivers.map((c) => (
            <button key={c} onClick={() => { onDriver(c); onClose(); }} className="min-h-[56px] flex flex-col items-center justify-center gap-1.5 text-[12px] font-bold border-b border-r border-rule">
              <i className={`block w-4 h-4 ${MODES[c].bg}`} aria-hidden />
              {MODES[c].label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const AppShell: React.FC<Props> = (props) => {
  const { mode } = useLayout();
  const [menu, setMenu] = useState(false);
  const close = React.useCallback(() => setMenu(false), []);
  const { settings, setFlag } = useSettings();
  const { onCustomiseBar } = props;
  const tipDone = React.useCallback((customise: boolean) => {
    setFlag('seenBarTip', true);
    if (customise) onCustomiseBar?.();
  }, [setFlag, onCustomiseBar]);

  if (mode === 'simple') {
    return (
      <div className="h-[100dvh] flex flex-col bg-paper text-ink">
        <main className="flex-1 min-h-0 overflow-y-auto pt-safe pl-safe pr-safe">{props.children}</main>
        <BottomTabs {...props} onMore={() => setMenu(true)} />
        {menu && <MenuSheet {...props} onClose={close} />}
        {props.tipReady && !settings.seenBarTip && !menu && <BarTip onDone={tipDone} />}
      </div>
    );
  }
  return (
    <div className="h-[100dvh] flex bg-paper text-ink">
      {mode === 'full' ? <Rail {...props} /> : <SlimRail {...props} onMenu={() => setMenu(true)} />}
      <main className="flex-1 min-w-0 min-h-0 overflow-y-auto pt-safe pr-safe pb-safe">{props.children}</main>
      {menu && <MenuSheet {...props} onClose={close} />}
    </div>
  );
};

