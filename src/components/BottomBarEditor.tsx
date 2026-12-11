import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Lock, Menu, Plus, X } from 'lucide-react';
import { useSettings, MAX_SHORTCUTS, DEFAULT_BOTTOM_BAR } from '../settings/SettingsContext';
import { Shortcut, ShortcutIcon, useBarShortcuts, useShortcutOptions } from '../shell/shortcuts';
import { Btn, Sheet } from '../brew/ui';

/** Settings → Bottom bar: pick up to 4 shortcuts and their order. More is fixed on the right. */
export const BottomBarEditor: React.FC = () => {
  const { settings, setBottomBar } = useSettings();
  const items = useBarShortcuts(settings.bottomBar);
  const options = useShortcutOptions();
  const [adding, setAdding] = useState(false);
  const ids = items.map((s) => s.id);
  const full = ids.length >= MAX_SHORTCUTS;

  const move = (i: number, d: -1 | 1) => {
    const next = [...ids];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setBottomBar(next);
  };
  const remove = (i: number) => setBottomBar(ids.filter((_, j) => j !== i));
  const add = (id: string) => { setBottomBar([...ids, id]); setAdding(false); };
  const isDefault = ids.join() === DEFAULT_BOTTOM_BAR.join();

  const iconBtn = 'w-11 h-11 flex items-center justify-center border border-rule disabled:opacity-25';

  return (
    <div className="mt-3 flex flex-col gap-3">
      {/* Preview, laid out like the real bar */}
      <div className="border border-ink grid" style={{ gridTemplateColumns: `repeat(${items.length + 1}, minmax(0, 1fr))` }} aria-label="Preview of your bottom bar">
        {items.map((s) => (
          <div key={s.id} className="h-16 min-w-0 px-1 flex flex-col items-center justify-center gap-1 text-[12px] font-semibold">
            <ShortcutIcon s={s} />
            <span className="max-w-full truncate">{s.label}</span>
          </div>
        ))}
        <div className="h-16 flex flex-col items-center justify-center gap-1 text-[12px] font-bold bg-tint">
          <Menu className="w-5 h-5" />
          More
        </div>
      </div>

      <ol className="border-t border-rule">
        {items.map((s, i) => (
          <li key={s.id} className="flex items-center gap-3 border-b border-rule min-h-[60px] py-1.5">
            <span className="w-6 text-center text-[13px] font-bold text-mute num">{i + 1}</span>
            <span className="w-6 flex justify-center"><ShortcutIcon s={s} /></span>
            <span className="flex-1 min-w-0">
              <b className="block text-[15px] truncate">{s.label}</b>
              <small className="block text-[12px] text-mute truncate">{s.kind === 'method' ? `${s.full} · opens its main recipe` : s.full === s.label ? 'Section' : s.full}</small>
            </span>
            <button type="button" className={iconBtn} onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${s.label} up`}><ArrowUp className="w-4 h-4" /></button>
            <button type="button" className={iconBtn} onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label={`Move ${s.label} down`}><ArrowDown className="w-4 h-4" /></button>
            <button type="button" className={iconBtn} onClick={() => remove(i)} disabled={items.length <= 1} aria-label={`Remove ${s.label}`}><X className="w-4 h-4" /></button>
          </li>
        ))}
        <li className="flex items-center gap-3 border-b border-rule min-h-[60px] py-1.5 text-mute">
          <span className="w-6 text-center text-[13px] font-bold num">{items.length + 1}</span>
          <span className="w-6 flex justify-center"><Menu className="w-5 h-5" /></span>
          <span className="flex-1 min-w-0">
            <b className="block text-[15px] text-ink">More</b>
            <small className="block text-[12px]">Always on the right. Opens every section and method.</small>
          </span>
          <span className="flex items-center gap-1 text-[12px] font-bold uppercase tracking-[0.08em]"><Lock className="w-3.5 h-3.5" /> Fixed</span>
        </li>
      </ol>

      <div className="flex flex-wrap items-center gap-2.5">
        <Btn size="md" onClick={() => setAdding(true)} disabled={full}><Plus className="w-4 h-4" /> Add shortcut</Btn>
        <Btn size="md" variant="ghost" onClick={() => setBottomBar(DEFAULT_BOTTOM_BAR)} disabled={isDefault}>Reset to default</Btn>
        <span className="text-[13px] text-mute">{full ? `The bar is full (${MAX_SHORTCUTS} shortcuts). Remove one to add another.` : `${MAX_SHORTCUTS - ids.length} more can fit.`}</span>
      </div>
      <p className="text-[13px] text-mute">The bar shows when your phone or tablet is upright.</p>

      {adding && (
        <Sheet title="Add a shortcut" sub={`${ids.length} of ${MAX_SHORTCUTS} used`} onClose={() => setAdding(false)}>
          <Group title="Sections" list={options.filter((o) => o.kind === 'section')} ids={ids} onPick={add} />
          <Group title="Brewing methods · opens Brew on that method" list={options.filter((o) => o.kind === 'method')} ids={ids} onPick={add} />
        </Sheet>
      )}
    </div>
  );
};

const Group: React.FC<{ title: string; list: Shortcut[]; ids: string[]; onPick: (id: string) => void }> = ({ title, list, ids, onPick }) => (
  <div className="mb-4">
    <div className="label-caps pb-1.5 border-b border-ink">{title}</div>
    <div className="grid grid-cols-2">
      {list.map((o) => {
        const on = ids.includes(o.id);
        return (
          <button key={o.id} type="button" disabled={on} onClick={() => onPick(o.id)}
            className="flex items-center gap-2.5 min-h-[52px] px-2 border-b border-rule text-left disabled:opacity-40 odd:border-r">
            <span className="w-6 flex justify-center shrink-0"><ShortcutIcon s={o} /></span>
            <span className="min-w-0">
              <b className="block text-[14.5px] truncate">{o.kind === 'section' ? o.full : o.label}</b>
              {on && <small className="block text-[11.5px]">On the bar</small>}
            </span>
          </button>
        );
      })}
    </div>
  </div>
);
