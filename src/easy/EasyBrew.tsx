import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, ChevronRight, Mic, MicOff, Pause, Play, RotateCcw } from 'lucide-react';
import { useCoffee } from '../context/CoffeeContext';
import { useSettings } from '../settings/SettingsContext';
import * as F from '../settings/format';
import { Bean, CoffeeCategory, Recipe, SensoryRating } from '../types/coffee';
import { MODES, MODE_ORDER } from '../brew/modes';
import { BrewSetup, freshness, rigFor, scaleSteps, setupFrom } from '../brew/model';
import { grindShort, shiftGrind, stepsFor } from '../brew/steps';
import { useBrewTimer, StepTime } from '../brew/useBrewTimer';
import { useVoiceControl } from '../brew/useVoiceControl';
import { ringDone, ringStep, unlockBell } from '../platform/bell';
import { addPhoto, photoSrc } from '../platform/photos';
import { onBack } from '../platform/native';
import { Btn, Sheet, Stepper } from '../brew/ui';
import { GrindRuler } from './GrindRuler';
import { METHOD_INFO, GRIND_WORDS, grindBand, greeting, setupWords, stepWords, tablespoons, tasteTip, waterWords } from './plain';

type Screen = 'home' | 'ready' | 'brewing' | 'taste';
type Taste = 'sour' | 'right' | 'bitter';

export const FreshDot: React.FC<{ bean?: Bean; light?: boolean }> = ({ bean, light }) => {
  const f = freshness(bean);
  if (!bean) return null;
  return (
    <span className="inline-flex items-center gap-1.5 text-[13.5px] font-bold">
      <i className={`w-2.5 h-2.5 shrink-0 ${f.state === 'peak' ? 'bg-ok' : f.state === 'past' ? 'bg-bad' : light ? 'border border-paper' : 'border border-ink'}`} aria-hidden />
      {f.state === 'peak' ? (f.days! <= 21 ? 'Perfect to brew now' : 'Good · drink it soon') : f.words}
    </span>
  );
};

/** The main recipe for a method: the one the user starred, else the first. */
export function mainRecipe(recipes: Recipe[], c: CoffeeCategory, mainId?: string) {
  return recipes.find((r) => r.id === mainId) ?? recipes.find((r) => r.category === c);
}

/**
 * Easy mode's Brew tab: one decision per screen. Home → Get ready → Brewing
 * (one step at a time) → How was it? Everything is still logged in full.
 */
export const EasyBrew: React.FC<{ pick: Recipe | null; onPicked: () => void; onBusy: (b: boolean) => void }> = ({ pick, onPicked, onBusy }) => {
  const { recipes, beans, gearProfiles, customMethods, userPreferences, logBrewSession, updateRecipe, getDialInAdvice } = useCoffee();
  const { settings } = useSettings();
  const u = settings.units;

  const favs = (userPreferences.favouriteCategories?.length ? userPreferences.favouriteCategories : (['filter', 'espresso'] as CoffeeCategory[])).slice(0, 2);
  const withRecipes = MODE_ORDER.filter((c) => recipes.some((r) => r.category === c));
  const [cat, setCat] = useState<CoffeeCategory>(favs.find((c) => withRecipes.includes(c)) ?? withRecipes[0] ?? 'filter');
  const [recipeId, setRecipeId] = useState<string | undefined>(undefined);
  const recipe = recipes.find((r) => r.id === recipeId) ?? mainRecipe(recipes, cat, userPreferences.defaultRecipePerCategory[cat]);
  const method = customMethods.find((m) => m.id === recipe?.methodId);
  const gear = recipe ? rigFor(recipe, gearProfiles, method) : undefined;

  const [screen, setScreen] = useState<Screen>('home');
  const [beanId, setBeanId] = useState<string | undefined>(undefined);
  const [setup, setSetup] = useState<BrewSetup | null>(null);
  const [more, setMore] = useState(false);
  const [sheet, setSheet] = useState<null | 'bean' | 'dose' | 'water' | 'grind'>(null);
  const [restartAsk, setRestartAsk] = useState(false);
  const [done, setDone] = useState<{ stepTimes: StepTime[]; totalSec: number } | null>(null);

  // A recipe tapped in My coffee opens straight on Get ready
  useEffect(() => {
    if (!pick) return;
    setCat(pick.category);
    setRecipeId(pick.id);
    setBeanId(pick.beanId);
    setSetup(setupFrom(pick, rigFor(pick, gearProfiles, customMethods.find((m) => m.id === pick.methodId))));
    setScreen('ready');
    onPicked();
  }, [pick]); // eslint-disable-line react-hooks/exhaustive-deps

  const bean = beans.find((b) => b.id === (beanId ?? recipe?.beanId)) ?? (beanId === undefined && !recipe?.beanId ? beans[0] : undefined);

  const baseSteps = recipe ? setup?.stepsOverride ?? stepsFor(recipe, method) : [];
  const steps = recipe && setup ? scaleSteps(baseSteps, setup.water / (recipe.yieldGrams || setup.water || 1)) : baseSteps;
  const timer = useBrewTimer(steps);
  const isWater = recipe ? MODES[recipe.category].scaleIsWater : true;

  useEffect(() => onBusy(screen === 'brewing' || screen === 'taste'), [screen, onBusy]);

  // Bells: one ring per step, a double ring at the end
  useEffect(() => {
    const unlock = () => unlockBell();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);
  const prevStep = useRef(timer.stepIndex);
  useEffect(() => {
    if (timer.started && timer.stepIndex > prevStep.current && settings.stepBell) ringStep();
    prevStep.current = timer.stepIndex;
  }, [timer.stepIndex, timer.started, settings.stepBell]);
  const prevOver = useRef(false);
  useEffect(() => {
    if (timer.overtime && !prevOver.current && settings.stepBell) ringDone();
    prevOver.current = timer.overtime;
  }, [timer.overtime, settings.stepBell]);

  const finish = useCallback(() => {
    const stepTimes = timer.finish();
    setDone({ stepTimes, totalSec: timer.elapsedSec });
    setScreen('taste');
  }, [timer]);
  const restart = useCallback(() => { timer.reset(); setRestartAsk(false); }, [timer]);

  const live = useRef({ timer, finish, restart, restartAsk });
  live.current = { timer, finish, restart, restartAsk };
  const voice = useVoiceControl((cmd) => {
    const L = live.current;
    switch (cmd.kind) {
      case 'start': L.timer.start(); return 'Heard: start ✓';
      case 'pause': L.timer.pause(); return 'Heard: stop · paused ✓';
      case 'finish': L.finish(); return 'Heard: finish ✓';
      case 'next': L.timer.next(); return 'Heard: next step ✓';
      case 'add': L.timer.addTime(cmd.seconds); return `Heard: add ${cmd.seconds} seconds ✓`;
      case 'restart': setRestartAsk(true); return 'Heard: restart · say “Yes” to confirm';
      case 'yes': if (L.restartAsk) { L.restart(); return 'Restarted ✓ · say “Start brew” when ready'; } return null;
      case 'no': if (L.restartAsk) { setRestartAsk(false); return 'Keep brewing ✓'; } return null;
    }
    return null;
  }, 'Listening: say “Start brew”, “Stop brew”, “Next step”, “Add 5 seconds” or “Restart”');

  // Android back: one screen back at a time; a running brew asks before it stops
  useEffect(() => onBack(() => {
    if (sheet) { setSheet(null); return true; }
    if (screen === 'ready') { setScreen('home'); return true; }
    if (screen === 'brewing') { if (timer.started) setRestartAsk(true); else setScreen('ready'); return true; }
    return false;
  }), [screen, sheet, timer.started]);

  const goReady = (r: Recipe) => {
    setRecipeId(r.id);
    setSetup({ ...setupFrom(r, rigFor(r, gearProfiles, customMethods.find((m) => m.id === r.methodId))), beanId: bean?.id ?? r.beanId });
    timer.reset();
    setScreen('ready');
  };

  if (!recipe) {
    return (
      <div className="p-6">
        <h1 className="text-[28px] font-extrabold leading-tight">No recipes yet</h1>
        <p className="text-mute mt-2 text-[15px]">Switch to Pro in Settings to add one, or run setup again.</p>
      </div>
    );
  }

  const info = METHOD_INFO[recipe.category];
  const mode = MODES[recipe.category];

  // ---------------- Home ----------------
  if (screen === 'home') {
    const others = withRecipes.filter((c) => !favs.includes(c));
    return (
      <div className="flex flex-col flex-1">
        <div className="px-5 pt-4 flex-1">
          <h1 className="text-[28px] font-extrabold leading-[1.1] tracking-[-0.01em] mt-1 mb-4">{greeting()}<br />What are you making?</h1>
          <div className="grid grid-cols-2 gap-2.5">
            {favs.map((c) => {
              const m = MODES[c];
              const on = cat === c;
              const has = recipes.some((r) => r.category === c);
              return (
                <button key={c} type="button" disabled={!has} onClick={() => { setCat(c); setRecipeId(undefined); }} aria-pressed={on}
                  className={`h-[150px] p-3.5 flex flex-col justify-between text-left ${m.bg} ${m.on} ${on ? 'outline outline-[3px] outline-offset-2 outline-ink' : 'opacity-90'} disabled:opacity-30`}>
                  <b className="text-[22px] font-extrabold leading-tight">{METHOD_INFO[c].name}</b>
                  <span className="text-[13px] leading-snug opacity-90">{METHOD_INFO[c].blurb}{on && <><br /><b>Selected ✓</b></>}</span>
                </button>
              );
            })}
          </div>
          {others.length > 0 && (
            <>
              <button type="button" onClick={() => setMore((x) => !x)} aria-expanded={more}
                className="mt-2.5 w-full h-12 border border-rule flex items-center justify-center gap-1 text-[14px] font-bold text-mute">
                Other ways to brew <ChevronRight className={`w-4 h-4 transition-transform ${more ? 'rotate-90' : ''}`} aria-hidden />
              </button>
              {more && (
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {others.map((c) => (
                    <button key={c} type="button" onClick={() => { setCat(c); setRecipeId(undefined); }} aria-pressed={cat === c}
                      className={`min-h-[56px] px-3 flex items-center gap-2.5 border text-[15px] font-bold text-left ${cat === c ? 'border-ink border-[3px]' : 'border-rule'}`}>
                      <i className={`w-3.5 h-3.5 shrink-0 ${MODES[c].bg}`} aria-hidden />{METHOD_INFO[c].name}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          <button type="button" onClick={() => setSheet('bean')} className="mt-4 w-full border border-ink p-3.5 text-left">
            <span className="label-caps block">Your coffee · tap to change</span>
            {bean ? (
              <>
                <b className="block text-[17px] font-extrabold mt-0.5">{bean.name}</b>
                {(bean.userNotes?.length || bean.tastingNotes?.length) ? (
                  <span className="block text-[13.5px] text-mute">{(bean.userNotes?.length ? bean.userNotes : bean.tastingNotes).slice(0, 3).join(' · ')}</span>
                ) : null}
                <span className="block mt-2"><FreshDot bean={bean} /></span>
              </>
            ) : (
              <b className="block text-[17px] font-extrabold mt-0.5">No bean chosen</b>
            )}
          </button>
        </div>
        <div className="px-5 pt-4 pb-3">
          <Btn variant="primary" className="w-full !min-h-[64px] !text-[19px]" onClick={() => goReady(recipe)}>Brew {info.name.toLowerCase()}</Btn>
        </div>
        {sheet === 'bean' && (
          <Sheet side={false} title="Which coffee?" onClose={() => setSheet(null)}>
            <ul className="flex flex-col">
              {beans.map((b) => (
                <li key={b.id}>
                  <button type="button" onClick={() => { setBeanId(b.id); setSheet(null); }}
                    className={`w-full min-h-[60px] py-2 px-1 border-b border-rule flex items-center gap-3 text-left ${bean?.id === b.id ? 'font-extrabold' : ''}`}>
                    {b.photoPath ? <img src={photoSrc(b.photoPath)} alt="" className="w-11 h-11 object-cover shrink-0" /> : <i className="w-11 h-11 bg-tint shrink-0" aria-hidden />}
                    <span className="min-w-0 flex-1">
                      <b className="block text-[16px] truncate">{b.name}</b>
                      <FreshDot bean={b} />
                    </span>
                    {bean?.id === b.id && <Check className="w-5 h-5" aria-label="Chosen" />}
                  </button>
                </li>
              ))}
            </ul>
            {!beans.length && <p className="text-[14px] text-mute">No beans yet. Add one in My coffee.</p>}
          </Sheet>
        )}
      </div>
    );
  }

  const s = setup ?? setupFrom(recipe, gear);
  const set = (fn: (x: BrewSetup) => BrewSetup) => setSetup((x) => fn(x ?? s));
  const band = grindBand(recipe.category, recipe.grindMicrons);
  const gw = GRIND_WORDS[band];
  const brewer = gear?.dripperModel || gear?.machineModel;

  // ---------------- Get ready ----------------
  if (screen === 'ready') {
    const sw = setupWords(recipe.category);
    const Row: React.FC<{ title: React.ReactNode; children?: React.ReactNode; onTap?: () => void; tapLabel?: string }> = ({ title, children, onTap, tapLabel }) => (
      <li className="grid grid-cols-[1fr_auto] gap-3 items-start px-5 py-3.5 border-b border-rule">
        <div className="min-w-0"><b className="block text-[17px] leading-tight">{title}</b>{children}</div>
        {onTap && <button type="button" onClick={onTap} className="min-h-[44px] px-3 border border-ink text-[13px] font-bold">{tapLabel ?? 'Change'}</button>}
      </li>
    );
    return (
      <div className="flex flex-col flex-1">
        <div className={`${mode.bg} ${mode.on} px-5 py-4`}>
          <div className="text-[22px] font-extrabold leading-tight">{info.name} · {recipe.title}</div>
          <div className="text-[13.5px] opacity-90 mt-0.5">{[bean?.name ?? 'No bean', brewer ? `your ${brewer}` : ''].filter(Boolean).join(' · ')}</div>
        </div>
        <p className="px-5 pt-3 text-[14px] text-mute">Here’s what you need. Tap Change to adjust anything.</p>
        <ul className="flex-1">
          <Row title="Coffee" onTap={() => setSheet('dose')}>
            <div className="num text-[26px] mt-0.5">{F.text(F.coffee(s.dose, u))}</div>
            <span className="text-[13.5px] text-mute">{tablespoons(s.dose)}</span>
          </Row>
          <Row title={`Grind it ${gw.name.toLowerCase()}`} onTap={() => setSheet('grind')} tapLabel="See it">
            <span className="block text-[13.5px] text-mute leading-snug">{gw.like[0].toUpperCase() + gw.like.slice(1)}{s.grind ? <> · on your grinder: <b className="text-ink">{s.grind}</b></> : null}</span>
            <button type="button" onClick={() => setSheet('grind')} className="mt-1 text-[13px] font-bold underline underline-offset-4 min-h-[36px]">What does {gw.name.toLowerCase()} look like?</button>
          </Row>
          <Row title={isWater ? 'Hot water' : 'Coffee in the cup'} onTap={() => setSheet('water')}>
            <div className="num text-[26px] mt-0.5">{F.text(F.scale(s.water, u, isWater))} · {F.text(F.temp(s.tempC, u))}</div>
            <span className="text-[13.5px] text-mute">{waterWords(s.tempC)}</span>
          </Row>
          <Row title={sw.title}><span className="block text-[13.5px] text-mute leading-snug mt-0.5">{sw.how}</span></Row>
        </ul>
        <div className="px-5 pt-4 pb-3 flex gap-2">
          <Btn className="!min-h-[64px]" onClick={() => setScreen('home')}>Back</Btn>
          <Btn variant="primary" className="flex-1 !min-h-[64px] !text-[19px]" onClick={() => { setScreen('brewing'); timer.reset(); timer.start(); }}>I’m ready · start</Btn>
        </div>
        {sheet === 'grind' && <GrindRuler band={band} setting={s.grind || undefined} onClose={() => setSheet(null)} />}
        {sheet === 'dose' && (
          <Sheet side={false} title="How much coffee?" sub="For this brew" onClose={() => setSheet(null)} footer={<Btn variant="primary" className="flex-1" onClick={() => setSheet(null)}>Done</Btn>}>
            <div className="flex items-center gap-4">
              <Stepper label="coffee" onMinus={() => set((x) => ({ ...x, dose: Math.max(1, +(x.dose - 0.5).toFixed(1)) }))} onPlus={() => set((x) => ({ ...x, dose: +(x.dose + 0.5).toFixed(1) }))}>{F.text(F.coffee(s.dose, u))}</Stepper>
              <span className="text-[13.5px] text-mute">{tablespoons(s.dose)}</span>
            </div>
          </Sheet>
        )}
        {sheet === 'water' && (
          <Sheet side={false} title={isWater ? 'Water' : 'Coffee in the cup'} sub="For this brew" onClose={() => setSheet(null)} footer={<Btn variant="primary" className="flex-1" onClick={() => setSheet(null)}>Done</Btn>}>
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3"><span className="w-24 text-[14px] font-bold">Amount</span>
                <Stepper label="amount" onMinus={() => set((x) => ({ ...x, water: Math.max(1, x.water - (isWater ? 10 : 1)) }))} onPlus={() => set((x) => ({ ...x, water: x.water + (isWater ? 10 : 1) }))}>{F.text(F.scale(s.water, u, isWater))}</Stepper></div>
              <div className="flex items-center gap-3"><span className="w-24 text-[14px] font-bold">Temperature</span>
                <Stepper label="temperature" onMinus={() => set((x) => ({ ...x, tempC: Math.max(60, x.tempC - 1) }))} onPlus={() => set((x) => ({ ...x, tempC: Math.min(100, x.tempC + 1) }))}>{F.text(F.temp(s.tempC, u))}</Stepper></div>
              <p className="text-[13.5px] text-mute">{waterWords(s.tempC)}</p>
            </div>
          </Sheet>
        )}
      </div>
    );
  }

  // ---------------- Brewing ----------------
  if (screen === 'brewing') {
    const i = timer.stepIndex;
    const step = steps[i];
    const nextStep = steps[i + 1];
    const last = i === steps.length - 1;
    const w = step?.targetWeightGrams ? F.text(F.scale(step.targetWeightGrams, u, isWater)) : undefined;
    const words = step ? stepWords(step, recipe.category, w) : { title: '', how: '' };
    const frac = timer.plannedSec > 0 ? Math.max(0, Math.min(1, 1 - timer.leftSec / timer.plannedSec)) : 1;
    const color = `rgb(var(${mode.cssVar}))`;
    return (
      <div className="flex flex-col flex-1">
        <div className="flex gap-1.5 px-5 pt-3.5" aria-hidden>
          {steps.map((x, k) => <i key={x.id} className="flex-1 h-2" style={{ background: k < i ? 'rgb(var(--ink))' : k === i ? color : 'rgb(var(--rule))' }} />)}
        </div>
        <div className="flex items-center justify-between px-5 pt-3">
          <span className="label-caps">Step {i + 1} of {steps.length}</span>
          <button type="button" onClick={voice.toggle} disabled={voice.busy} aria-pressed={voice.on}
            className={`min-h-[40px] px-3 border text-[13px] font-bold flex items-center gap-1.5 ${voice.on ? 'bg-ink text-paper border-ink' : 'border-rule'}`}>
            {voice.on ? <Mic className="w-4 h-4" aria-hidden /> : <MicOff className="w-4 h-4" aria-hidden />}{voice.on ? 'Listening' : 'Voice'}
          </button>
        </div>
        <h1 className="px-5 pt-1.5 text-[32px] font-extrabold leading-[1.08] tracking-[-0.01em]">{timer.overtime ? 'All done. Time to taste' : words.title}</h1>
        <p className="px-5 pt-2 text-[15px] leading-snug">{timer.overtime ? 'Take the cup off the scale and give it a sip.' : words.how}</p>
        <div className="mx-auto mt-5 w-[220px] h-[220px] rounded-full flex items-center justify-center"
          style={{ background: `conic-gradient(${color} 0 ${frac * 100}%, rgb(var(--tint)) ${frac * 100}% 100%)` }}>
          <div className="w-[184px] h-[184px] rounded-full bg-paper flex flex-col items-center justify-center">
            <span className="num text-[72px] leading-[0.9]">{timer.overtime ? F.clock(timer.elapsedSec, u) : F.countdown(timer.leftSec, u)}</span>
            <small className="text-[13px] text-mute font-semibold mt-1">{timer.overtime ? 'total time' : timer.running ? 'left in this step' : 'paused'}</small>
          </div>
        </div>
        {w && !timer.overtime && <div className="flex justify-center mt-4"><span className="border border-ink px-3 py-2 text-[16px] font-bold">{step.action === 'press' || step.action === 'wait' ? 'Stop at' : 'Pour to'} {w}</span></div>}
        {nextStep && !timer.overtime && (
          <p className="mx-5 mt-4 px-3 py-2.5 bg-tint text-[13.5px] text-mute">Next: <b className="text-ink">{stepWords(nextStep, recipe.category).title}</b>{settings.stepBell ? ' · a bell rings when it’s time' : ''}</p>
        )}
        <div className="mt-auto grid grid-cols-[1fr_1.6fr] gap-2.5 px-5 pt-4 pb-3">
          <Btn className="!min-h-[60px]" onClick={timer.toggle}>{timer.running ? <><Pause className="w-5 h-5" aria-hidden />Pause</> : <><Play className="w-5 h-5" aria-hidden />Resume</>}</Btn>
          {last || timer.overtime
            ? <Btn variant="primary" className="!min-h-[60px]" onClick={finish}>Done · taste it</Btn>
            : <Btn variant="primary" className="!min-h-[60px]" onClick={timer.next}>Next step</Btn>}
        </div>
        {restartAsk && (
          <Sheet side={false} title="Start this brew again?" onClose={() => setRestartAsk(false)}
            footer={<><Btn className="flex-1" onClick={() => setRestartAsk(false)}>Keep brewing</Btn><Btn variant="primary" className="flex-1" onClick={() => { restart(); setScreen('ready'); }}><RotateCcw className="w-5 h-5" aria-hidden />Start again</Btn></>}>
            <p className="text-[14.5px]">The timer goes back to the start. Nothing is saved for this brew.</p>
          </Sheet>
        )}
        {voice.ui}
      </div>
    );
  }

  // ---------------- How was it? ----------------
  return (
    <EasyTaste recipe={recipe} setup={s} bean={bean} done={done} gearName={brewer}
      onDone={(t, note, photo, useTip) => {
        const verdict: SensoryRating['verdict'] = t === 'sour' ? 'under_extracted' : t === 'bitter' ? 'over_extracted' : 'balanced';
        const totalSec = done?.totalSec ?? 0;
        const flowGs = s.water / Math.max(1, totalSec);
        logBrewSession({
          recipeId: recipe.id,
          recipeTitle: recipe.title,
          category: recipe.category,
          beanName: bean?.name || 'Unknown bean',
          beanId: bean?.id,
          actualDoseGrams: s.dose,
          actualYieldGrams: s.water,
          actualRatio: Number((s.water / (s.dose || 1)).toFixed(2)),
          actualPreInfusionSeconds: recipe.preInfusionSeconds,
          actualTotalTimeSeconds: Math.round(totalSec * 10) / 10,
          actualFlowRateGs: Number(flowGs.toFixed(2)),
          sensory: { overall: t === 'right' ? 4 : 2, acidity: t === 'sour' ? 4 : 3, sweetness: t === 'right' ? 4 : 2, bitterness: t === 'bitter' ? 4 : 2, body: 3, verdict },
          sensoryNotes: note.trim(),
          dialInAdvice: getDialInAdvice(recipe.category, Math.round(totalSec), recipe.targetTotalTimeSeconds, flowGs, recipe.targetFlowRateGs, undefined, verdict),
          grindSetting: s.grind,
          waterTempC: s.tempC,
          waterGrams: s.water,
          stepTimes: done?.stepTimes,
          prepUsed: s.prep.map((p) => ({ name: p.name, tool: p.tool, use: p.use })),
          photoPath: photo,
          toolsUsed: { machine: gear?.machineModel, grinder: gear?.grinderModel, dripper: gear?.dripperModel, paper: gear?.filterPaperType },
        });
        if (useTip) {
          const g = shiftGrind(s.grind, t === 'sour' ? -2 : 2);
          if (g) updateRecipe(recipe.id, { grindSetting: g });
        }
        timer.reset();
        setDone(null);
        setScreen('home');
      }} />
  );
};

const EasyTaste: React.FC<{
  recipe: Recipe; setup: BrewSetup; bean?: Bean; done: { totalSec: number } | null; gearName?: string;
  onDone: (t: Taste, note: string, photo: string | undefined, useTip: boolean) => void;
}> = ({ recipe, setup, onDone }) => {
  const [t, setT] = useState<Taste | null>(null);
  const [useTip, setUseTip] = useState(true);
  const [note, setNote] = useState('');
  const [noteOpen, setNoteOpen] = useState(false);
  const [photo, setPhoto] = useState<string | undefined>(undefined);
  const tip = t ? tasteTip(t) : null;
  const nextGrind = useMemo(() => (t && t !== 'right' ? shiftGrind(setup.grind, t === 'sour' ? -2 : 2) : null), [t, setup.grind]);
  const FACES: { id: Taste; label: string; face: string }[] = [
    { id: 'sour', label: 'Sour', face: '😖' },
    { id: 'right', label: 'Just right', face: '😋' },
    { id: 'bitter', label: 'Bitter', face: '😣' },
  ];
  return (
    <div className="flex flex-col flex-1">
      <h1 className="px-5 pt-5 text-[30px] font-extrabold leading-[1.1]">How does it taste?</h1>
      <p className="px-5 text-[14px] text-mute mt-1">Take a sip. Pick the closest one.</p>
      <div className="grid grid-cols-3 gap-2 px-5 pt-3.5" role="radiogroup" aria-label="How it tasted">
        {FACES.map((f) => (
          <button key={f.id} type="button" role="radio" aria-checked={t === f.id} onClick={() => setT(f.id)}
            className={`h-[112px] border border-ink flex flex-col items-center justify-center gap-1.5 text-[15px] font-bold ${t === f.id ? 'bg-ink text-paper' : ''}`}>
            <span className="text-[34px] leading-none" aria-hidden>{f.face}</span>{f.label}
          </button>
        ))}
      </div>
      {tip && (
        <div className="mx-5 mt-4 border-2 border-ink p-3.5">
          <div className="label-caps">{tip.head}</div>
          <div className="text-[18px] font-extrabold leading-tight mt-1">{tip.body}</div>
          <p className="text-[13.5px] text-mute mt-1.5 leading-snug">{tip.sub}</p>
          {nextGrind && (
            <button type="button" role="checkbox" aria-checked={useTip} onClick={() => setUseTip((x) => !x)}
              className="mt-3 w-full min-h-[48px] flex items-center gap-2.5 text-[14.5px] font-bold text-left">
              <i className={`w-5 h-5 shrink-0 border-[1.5px] border-ink flex items-center justify-center ${useTip ? 'bg-ink text-paper' : ''}`}>{useTip && <Check className="w-3.5 h-3.5" strokeWidth={3} />}</i>
              Use grinder setting {grindShort(nextGrind)} next time (now {grindShort(setup.grind)})
            </button>
          )}
        </div>
      )}
      <div className="flex gap-2 px-5 pt-3.5">
        <button type="button" onClick={async () => { const p = await addPhoto('camera', 'brew'); if (p) setPhoto(p); }}
          className="flex-1 min-h-[48px] border border-rule flex items-center justify-center gap-2 text-[14px] font-bold">
          {photo ? <><img src={photoSrc(photo)} alt="Your brew" className="w-8 h-8 object-cover" />Photo added</> : <><Camera className="w-4 h-4" aria-hidden />Add a photo</>}
        </button>
        <button type="button" onClick={() => setNoteOpen((x) => !x)} aria-expanded={noteOpen}
          className="flex-1 min-h-[48px] border border-rule text-[14px] font-bold">{note ? 'Note added ✓' : '✎ Add a note'}</button>
      </div>
      {noteOpen && (
        <label className="block px-5 pt-2.5">
          <span className="sr-only">Note</span>
          <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything to remember? e.g. lovely with milk"
            className="w-full border border-ink p-3 text-[15px] bg-paper text-ink" />
        </label>
      )}
      <div className="mt-auto px-5 pt-4 pb-3">
        <Btn variant="primary" disabled={!t} className="w-full !min-h-[64px] !text-[19px]" onClick={() => t && onDone(t, note, photo, useTip && !!nextGrind)}>
          {t ? 'Done' : 'Pick one above'}
        </Btn>
        <p className="text-[12px] text-mute text-center mt-2">{recipe.title} · saved to your history</p>
      </div>
    </div>
  );
};
