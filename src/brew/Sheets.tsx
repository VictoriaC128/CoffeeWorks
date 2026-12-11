import React, { useEffect, useRef, useState } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import { BrewModel, ChangeSection, beanAgeDays } from './model';
import { Btn, Caps, Sheet, TapToType } from './ui';
import { useCoffee } from '../context/CoffeeContext';
import { shiftGrind, grindShort, parseGrind } from './steps';
import { MODES, ALL_MODES, lotFor } from './modes';
import { CoffeeCategory, Recipe } from '../types/coffee';
import * as F from '../settings/format';
import { InfoTip } from './InfoTip';
import { useSettings } from '../settings/SettingsContext';

/** Change bean or grind mid-brew. The timer keeps running. */
export const ChangeSheet: React.FC<{ m: BrewModel; side: boolean; section?: ChangeSection; onClose: () => void; onOpenGear: () => void }> = ({ m, side, section, onClose, onOpenGear }) => {
  const { beans, updateRecipe, recipes, gearProfiles, userPreferences, customMethods } = useCoffee();
  const { settings } = useSettings();
  const [gearId, setGearId] = useState(m.gear?.id);
  const refs = { method: useRef<HTMLDivElement>(null), gear: useRef<HTMLDivElement>(null), bean: useRef<HTMLDivElement>(null), grind: useRef<HTMLDivElement>(null) };
  useEffect(() => { if (section) refs[section].current?.scrollIntoView({ block: 'start' }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const cat = m.method?.parent ?? m.recipe.category;
  const rigs = gearProfiles.filter((g) => g.category === cat);
  const mainOf = (c: CoffeeCategory) => recipes.find((r) => r.id === userPreferences.defaultRecipePerCategory[c]) ?? recipes.find((r) => r.category === c);
  const methodTiles = ALL_MODES.filter((c) => !!mainOf(c));
  const [beanId, setBeanId] = useState(m.setup.beanId);
  const [grind, setGrind] = useState(m.setup.grind);
  const [alsoRecipe, setAlsoRecipe] = useState(false);
  const steppable = shiftGrind(grind, 1) !== null;
  const t = m.timer;

  const apply = () => {
    m.setSetup((s) => ({ ...s, beanId, grind, gearId }));
    if (alsoRecipe) updateRecipe(m.recipe.id, { beanId, grindSetting: grind, gearId });
    onClose();
  };

  return (
    <Sheet
      side={side}
      title="Change brew"
      sub={t.started ? <>For brew {m.brewNumber} only. The timer keeps running: {F.clock(t.elapsedSec, settings.units)}</> : <>For brew {m.brewNumber}.</>}
      onClose={onClose}
      footer={<><Btn className="flex-1" onClick={onClose}>Cancel</Btn><Btn variant="primary" className="flex-[1.6]" onClick={apply}>{t.running ? 'Apply · keep brewing' : 'Apply'}</Btn></>}
    >
      <div ref={refs.method} className="scroll-mt-2">
        <div className="flex justify-between items-baseline mb-1.5"><Caps>Brewing method</Caps>
          <button type="button" onClick={() => m.open('picker')} className="min-h-[40px] text-[12.5px] font-bold underline underline-offset-4">Pick a recipe</button></div>
        <div role="radiogroup" aria-label="Brewing method" className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {methodTiles.map((c) => {
            const on = m.recipe.category === c && !m.method;
            const md = MODES[c];
            return (
              <button key={c} type="button" role="radio" aria-checked={on} onClick={() => { const r = mainOf(c); if (r && !on) m.switchTo(r); }}
                className={`min-h-[52px] px-3 border text-left flex items-center gap-2.5 text-[14px] font-bold ${on ? `${md.bg} ${md.on} border-transparent` : 'border-rule'}`}>
                <i className={`w-3.5 h-3.5 shrink-0 ${md.bg} ${on ? 'border border-current' : ''}`} aria-hidden />{md.label}
              </button>
            );
          })}
          {customMethods.filter((x) => recipes.some((r) => r.methodId === x.id)).map((x) => {
            const on = m.method?.id === x.id;
            const md = MODES[x.parent];
            return (
              <button key={x.id} type="button" role="radio" aria-checked={on} onClick={() => { const r = recipes.find((y) => y.methodId === x.id); if (r && !on) m.switchTo(r); }}
                className={`min-h-[52px] px-3 border text-left flex items-center gap-2.5 text-[14px] font-bold ${on ? `${md.bg} ${md.on} border-transparent` : 'border-rule'}`}>
                <i className={`w-3.5 h-3.5 shrink-0 ${md.bg} ${on ? 'border border-current' : ''}`} aria-hidden /><span className="truncate">{x.name}</span>
              </button>
            );
          })}
        </div>
        <p className="text-[12px] text-mute mt-1.5">A method opens with its main recipe.{t.started ? ' Switching ends the current brew; it asks first.' : ''}</p>
      </div>

      <div ref={refs.gear} className="mt-5 scroll-mt-2">
        <div className="flex justify-between items-baseline mb-1"><Caps>Gear · {MODES[cat].label} rigs</Caps>
          <button type="button" onClick={onOpenGear} className="min-h-[40px] text-[12.5px] font-bold underline underline-offset-4">Edit tools in Gear</button></div>
        <div role="radiogroup" aria-label="Rig">
          {rigs.map((g) => {
            const on = g.id === gearId;
            return (
              <button key={g.id} type="button" role="radio" aria-checked={on} onClick={() => setGearId(g.id)}
                className="w-full grid grid-cols-[22px_1fr] gap-3 items-center py-2.5 border-b border-rule text-left min-h-[52px]">
                <i className={`w-[18px] h-[18px] border-[1.5px] border-ink rounded-full ${on ? 'bg-[radial-gradient(circle,rgb(var(--ink))_0_4.5px,transparent_5.5px)]' : ''}`} />
                <span className="min-w-0"><b className="block text-[14px] truncate">{g.name}</b><small className="block text-[12px] text-mute truncate">{[g.dripperModel || g.machineModel?.split('/')[0].trim(), g.grinderModel?.split('(')[0].trim()].filter(Boolean).join(' · ')}</small></span>
              </button>
            );
          })}
          {rigs.length === 0 && <p className="text-[13.5px] text-mute py-2">No {MODES[cat].label} rig yet. Tap Edit tools in Gear to add one.</p>}
        </div>
      </div>

      <div ref={refs.bean} className="mt-5 scroll-mt-2" />
      <Caps className="mb-1">Bean · from your Beans</Caps>
      <div role="radiogroup" aria-label="Bean">
        {beans.map((b) => {
          const on = b.id === beanId;
          const age = beanAgeDays(b);
          return (
            <button key={b.id} type="button" role="radio" aria-checked={on} onClick={() => setBeanId(b.id)}
              className="w-full grid grid-cols-[22px_1fr_auto] gap-3 items-center py-2.5 border-b border-rule text-left min-h-[52px]">
              <i className={`w-[18px] h-[18px] border-[1.5px] border-ink rounded-full ${on ? 'bg-[radial-gradient(circle,rgb(var(--ink))_0_4.5px,transparent_5.5px)]' : ''}`} />
              <span className="min-w-0"><b className="block text-[14px] truncate">{b.name}</b><small className="text-[12px] text-mute">{b.origin} · {b.processMethod.replace(/_/g, ' ')} · {b.roastLevel.replace(/_/g, '-')}</small></span>
              <em className={`not-italic text-[12px] text-right ${on ? 'font-bold' : 'text-mute'}`}>{age !== undefined ? `${age} d` : ''}{on && m.setup.beanId === b.id ? <><br />in use</> : null}</em>
            </button>
          );
        })}
      </div>

      <div ref={refs.grind} className="flex justify-between mt-5 mb-1.5 scroll-mt-2"><Caps>Grind</Caps>{grind !== m.setup.grind && <Caps>was {grindShort(m.setup.grind)}</Caps>}</div>
      {steppable ? (
        <div className="grid grid-cols-[64px_1fr_64px] border border-ink h-[76px]">
          <button type="button" onClick={() => setGrind(shiftGrind(grind, -1)!)} className="flex items-center justify-center" aria-label="Finer"><Minus className="w-6 h-6" strokeWidth={2.5} /></button>
          <div className={`border-x border-ink flex flex-col items-center justify-center num font-extrabold text-[42px] leading-none ${grind !== m.setup.grind ? m.mode.text : ''}`}>
            <TapToType label="Grind" value={grindShort(grind)} onCommit={(t) => {
              const v = t.trim().replace(/^#/, '');
              const g = parseGrind(grind);
              if (!v) return false;
              if (g && /^\d+(\.\d+)?$/.test(v)) setGrind(`${g.prefix}${v}${g.suffix}`); else setGrind(t.trim());
              return true;
            }} />
            {grind !== m.setup.grind && <s className="text-[13px] text-mute font-semibold mt-1" style={{ fontStretch: '100%' }}>{grindShort(m.setup.grind)}</s>}
          </div>
          <button type="button" onClick={() => setGrind(shiftGrind(grind, 1)!)} className="flex items-center justify-center" aria-label="Coarser"><Plus className="w-6 h-6" strokeWidth={2.5} /></button>
        </div>
      ) : (
        <input value={grind} onChange={(e) => setGrind(e.target.value)} className="w-full h-12 border border-ink px-3 text-[16px] font-semibold" aria-label="Grind setting" />
      )}
      <div className="mt-1 flex items-center gap-2 text-[12.5px] text-mute">
        <span className="truncate">{grind}</span>
        <InfoTip title="Why change the grind here">Ground at a different setting than planned? Fix it here so History and dial-in use what you really ground.</InfoTip>
      </div>

      <div className="mt-4 flex flex-col gap-1">
        <div className="grid grid-cols-[24px_1fr] gap-2.5 py-1.5 text-[13.5px]">
          <i className="w-5 h-5 bg-ink text-paper flex items-center justify-center"><Check className="w-3.5 h-3.5" strokeWidth={3} /></i>
          <span><b className="block">Log on this brew</b><small className="text-mute">Brew {m.brewNumber} saves with this gear, bean and grind</small></span>
        </div>
        <button type="button" role="checkbox" aria-checked={alsoRecipe} onClick={() => setAlsoRecipe((x) => !x)} className="grid grid-cols-[24px_1fr] gap-2.5 py-1.5 text-[13.5px] text-left min-h-[48px]">
          <i className={`w-5 h-5 border-[1.5px] border-ink flex items-center justify-center ${alsoRecipe ? 'bg-ink text-paper' : ''}`}>{alsoRecipe && <Check className="w-3.5 h-3.5" strokeWidth={3} />}</i>
          <span><b className="block">Also update recipe {m.lot}</b><small className="text-mute">Next brews start with this gear, bean and grind</small></span>
        </button>
      </div>
    </Sheet>
  );
};

/** Fast recipe switching from the label band (café mode: one tap per recipe). */
export const RecipePicker: React.FC<{ m: BrewModel; side: boolean; onPick: (r: Recipe, gearId?: string) => void; onClose: () => void }> = ({ m, side, onPick, onClose }) => {
  const { recipes, userPreferences, customMethods, gearProfiles } = useCoffee();
  const { settings } = useSettings();
  const running = m.timer.started;
  return (
    <Sheet side={side} title="Switch brewing method" sub={running ? 'Switching ends the current brew; it asks first.' : 'Tap a method, one of your rigs, or a recipe.'} onClose={onClose}>
      {ALL_MODES.map((c) => {
        const list = recipes.filter((r) => r.category === c);
        if (!list.length) return null;
        return (
          <section key={c} className="mb-4">
            <button type="button"
              onClick={() => { const d = recipes.find((r) => r.id === userPreferences.defaultRecipePerCategory[c]) || list[0]; onPick(d); onClose(); }}
              className={`w-full min-h-[48px] px-3 flex items-center gap-2.5 text-left ${m.recipe.category === c ? `${MODES[c].bg} ${MODES[c].on}` : 'bg-tint'}`}
              aria-label={`Switch to ${MODES[c].label}`}>
              <i className={`w-3.5 h-3.5 shrink-0 ${MODES[c].bg} border border-current`} aria-hidden />
              <b className="text-[15px]">{MODES[c].label}</b>
              <span className="ml-auto text-[12px] opacity-80">{list.length} recipe{list.length === 1 ? '' : 's'}</span>
            </button>
            {gearProfiles.some((g) => g.category === c) && (
              <div className="flex flex-wrap items-center gap-2 py-2 border-b border-rule">
                <span className="label-caps !text-[10px] mr-1">Your gear</span>
                {gearProfiles.filter((g) => g.category === c).map((g) => {
                  const on = m.gear?.id === g.id && m.recipe.category === c;
                  return (
                    <button key={g.id} type="button" aria-pressed={on}
                      onClick={() => { const d = recipes.find((r) => r.id === userPreferences.defaultRecipePerCategory[c]) || list[0]; onPick(d, g.id); onClose(); }}
                      className={`min-h-[40px] px-3 border text-[13px] font-bold max-w-full truncate ${on ? 'bg-ink text-paper border-ink' : 'border-ink'}`}>
                      {g.name}
                    </button>
                  );
                })}
              </div>
            )}
            {list.map((r) => {
              const on = r.id === m.recipe.id;
              const isDefault = userPreferences.defaultRecipePerCategory[c] === r.id;
              return (
                <button key={r.id} type="button" onClick={() => { onPick(r); onClose(); }}
                  className={`w-full text-left py-2.5 border-b border-rule grid grid-cols-[1fr_auto] gap-3 items-baseline min-h-[52px] disabled:opacity-40 ${on ? 'font-bold' : ''}`}>
                  <span className="min-w-0">
                    <span className="block text-[14.5px] truncate">{r.title}</span>
                    <span className="text-[12px] text-mute">{lotFor(r, recipes)}{r.methodId ? ` · ${customMethods.find((x) => x.id === r.methodId)?.name ?? ''}` : ''}{isDefault ? ' · main recipe' : ''} · {F.text(F.coffee(r.doseGrams, settings.units))} → {F.text(F.scale(r.yieldGrams, settings.units, MODES[c].scaleIsWater))}</span>
                  </span>
                  {on && <Check className="w-4 h-4" />}
                </button>
              );
            })}
          </section>
        );
      })}
    </Sheet>
  );
};

/** Choose which Gear rig this brew uses; tools follow the rig live. */
export const RigSheet: React.FC<{ m: BrewModel; side: boolean; onClose: () => void; onOpenGear: () => void }> = ({ m, side, onClose, onOpenGear }) => {
  const { gearProfiles } = useCoffee();
  const cat = m.method?.parent ?? m.recipe.category;
  const list = [...gearProfiles].sort((a, b) => Number(b.category === cat) - Number(a.category === cat));
  return (
    <Sheet side={side} title="Choose gear" sub={`Rigs for ${MODES[cat].label} first. Tools in prep follow the rig you pick.`} onClose={onClose}
      footer={<Btn className="flex-1" onClick={onOpenGear}>Edit tools in Gear</Btn>}>
      <div role="radiogroup" aria-label="Rig">
        {list.map((g) => {
          const on = g.id === m.gear?.id;
          return (
            <button key={g.id} type="button" role="radio" aria-checked={on} onClick={() => { m.setSetup((s) => ({ ...s, gearId: g.id })); onClose(); }}
              className="w-full grid grid-cols-[22px_1fr_auto] gap-3 items-center py-2.5 border-b border-rule text-left min-h-[56px]">
              <i className={`w-[18px] h-[18px] border-[1.5px] border-ink rounded-full ${on ? 'bg-[radial-gradient(circle,rgb(var(--ink))_0_4.5px,transparent_5.5px)]' : ''}`} />
              <span className="min-w-0">
                <b className="block text-[14.5px] truncate">{g.name}</b>
                <small className="block text-[12px] text-mute truncate">{[g.dripperModel || g.machineModel, g.grinderModel?.split('(')[0].trim()].filter(Boolean).join(' · ')}</small>
              </span>
              <span className="flex items-center gap-1.5 text-[11px] text-mute"><i className={`w-3 h-3 ${MODES[g.category]?.bg ?? 'bg-mode-other'}`} />{MODES[g.category]?.label ?? 'Other'}</span>
            </button>
          );
        })}
        {list.length === 0 && <p className="text-[14px] text-mute">No rigs yet. Add one in Gear.</p>}
      </div>
    </Sheet>
  );
};
