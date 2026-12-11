import React, { useCallback, useEffect, useState } from 'react';
import { Coffee, Package, Settings as Cog } from 'lucide-react';
import { Recipe } from '../types/coffee';
import { onBack } from '../platform/native';
import { EasyBrew } from './EasyBrew';
import { EasyMyCoffee } from './EasyMyCoffee';
import { EasySettings } from './EasySettings';

type EasyTab = 'brew' | 'coffee' | 'settings';

/** Easy mode: three tabs, one column, big buttons. Uses the same data as Pro. */
export const EasyApp: React.FC<{ onOpenSetup: () => void }> = ({ onOpenSetup }) => {
  const [tab, setTab] = useState<EasyTab>('brew');
  const [pick, setPick] = useState<Recipe | null>(null);
  const [busy, setBusy] = useState(false);
  const onBusy = useCallback((b: boolean) => setBusy(b), []);

  useEffect(() => onBack(() => {
    if (tab !== 'brew') { setTab('brew'); return true; }
    return false;
  }), [tab]);

  const TABS: { id: EasyTab; label: string; icon: React.ReactNode }[] = [
    { id: 'brew', label: 'Brew', icon: <Coffee className="w-5 h-5" aria-hidden /> },
    { id: 'coffee', label: 'My coffee', icon: <Package className="w-5 h-5" aria-hidden /> },
    { id: 'settings', label: 'Settings', icon: <Cog className="w-5 h-5" aria-hidden /> },
  ];

  return (
    <div className="h-[100dvh] flex flex-col bg-paper text-ink pt-safe">
      <header className="flex items-center justify-between px-5 pt-3 pb-1 shrink-0">
        <span className="text-[19px] font-black tracking-[-0.01em]" style={{ fontStretch: '112%' }}>CoffeeWorks</span>
        <span className="text-[11px] font-extrabold uppercase tracking-[0.08em] border border-ink px-2 py-1">Easy</span>
      </header>
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-[560px] mx-auto min-h-full flex flex-col">
          {/* Brew stays mounted so a running brew keeps its time while you look at other tabs */}
          <div className={tab === 'brew' ? 'flex-1 flex flex-col' : 'hidden'}>
            <EasyBrew pick={pick} onPicked={() => setPick(null)} onBusy={onBusy} />
          </div>
          {tab === 'coffee' && <EasyMyCoffee onBrew={(r) => { setPick(r); setTab('brew'); }} />}
          {tab === 'settings' && <EasySettings onOpenSetup={onOpenSetup} />}
        </div>
      </main>
      <nav className="shrink-0 border-t border-ink grid grid-cols-3 pb-safe" aria-label="Sections">
        {TABS.map((t) => {
          const on = tab === t.id;
          return (
            <button key={t.id} type="button" onClick={() => setTab(t.id)} aria-current={on ? 'page' : undefined}
              className={`h-16 flex flex-col items-center justify-center gap-0.5 text-[13px] ${on ? 'font-extrabold text-ink shadow-[inset_0_3px_0_rgb(var(--ink))]' : 'font-semibold text-mute'}`}>
              {t.icon}{t.label}{t.id === 'brew' && busy && !on ? ' ●' : ''}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
