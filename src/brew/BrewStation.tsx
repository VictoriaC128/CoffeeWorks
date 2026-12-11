import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCoffee } from '../context/CoffeeContext';
import { useLayout } from '../shell/LayoutContext';
import { onBack } from '../platform/native';
import { BrewModel, BrewSetup, ChangeSection, choicesFromPrep, mergePrep, rigFor, scaleSteps, setupFrom } from './model';
import * as F from '../settings/format';
import { lotFor, methodLabel, modeFor } from './modes';
import { defaultPrep, stepsFor } from './steps';
import { useBrewTimer, StepTime } from './useBrewTimer';
import { RunningView } from './RunningView';
import { PrepView } from './PrepView';
import { StepEditor, SaveTarget } from './StepEditor';
import { TasteView } from './TasteView';
import { ChangeSheet, RecipePicker, RigSheet } from './Sheets';
import { Sheet } from './ui';
import { RotateCcw } from 'lucide-react';
import { useSettings } from '../settings/SettingsContext';
import { ringDone, ringStep, unlockBell } from '../platform/bell';
import { useVoiceControl } from './useVoiceControl';
import { SaveRecipeSheet } from './SaveRecipe';
import { BrewStep, CoffeeCategory, Recipe } from '../types/coffee';
import { Btn } from './ui';

type Phase = 'brew' | 'prep' | 'steps' | 'taste';
export type BrewState = 'ready' | 'running' | 'tasting';

/**
 * The Live Brew Station. Stays mounted while other tabs are open so a running
 * brew keeps its time; `visible` only hides it.
 */
export const BrewStation: React.FC<{ visible: boolean; onState: (s: BrewState) => void; onGoTo: (tab: 'recipes') => void; onOpenGear: (c: CoffeeCategory) => void }> = ({ visible, onState, onGoTo, onOpenGear }) => {
  const { recipes, selectedRecipeForBrew, setSelectedRecipeForBrew, beans, gearProfiles, waterProfiles, sessions, addRecipe, updateRecipe, customMethods } = useCoffee();
  const { mode: layout } = useLayout();

  // Prefer the live copy from the vault (picks up edits); keep ad-hoc variants (Drink Lab) as given.
  const recipe: Recipe | undefined = useMemo(() => {
    const sel = selectedRecipeForBrew;
    if (!sel) return recipes[0];
    if (sel.isAdHoc) return sel;
    return recipes.find((r) => r.id === sel.id) ?? sel;
  }, [recipes, selectedRecipeForBrew]);

  const method = customMethods.find((x) => x.id === recipe?.methodId);
  const [setup, setSetupState] = useState<BrewSetup | null>(() => (recipe ? setupFrom(recipe, rigFor(recipe, gearProfiles, method)) : null));
  const [resetToken, setResetToken] = useState(0);
  // A rig picked together with a method switch (Change brew / Switch brewing method)
  const pendingGear = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (recipe) setSetupState(setupFrom(recipe, rigFor(recipe, gearProfiles, method, pendingGear.current)));
    pendingGear.current = undefined;
  }, [recipe?.id, resetToken]); // eslint-disable-line react-hooks/exhaustive-deps
  const setSetup = useCallback((fn: (s: BrewSetup) => BrewSetup) => setSetupState((s) => (s ? fn(s) : s)), []);
  const gear = recipe ? rigFor(recipe, gearProfiles, method, setup?.gearId) : undefined;

  // Gear edits (or picking another rig) show straight away: tool names come live
  // from the rig, the user's Use/Skip choices are kept.
  const gearSig = gear ? JSON.stringify(gear) : '';
  useEffect(() => {
    if (!recipe) return;
    setSetup((s) => ({ ...s, gearId: gear?.id, prep: mergePrep(defaultPrep(recipe, gear), choicesFromPrep(s.prep)) }));
  }, [gearSig]); // eslint-disable-line react-hooks/exhaustive-deps

  const [phase, setPhase] = useState<Phase>('brew');

  // Recipe edits made in Recipes reach Brew: straight away before a brew starts,
  // or at the next Restart / brew if one is running (never mid-pour).
  const recipeSig = recipe ? JSON.stringify([recipe.doseGrams, recipe.yieldGrams, recipe.waterTempC, recipe.grindSetting, recipe.beanId, recipe.waterProfileId, recipe.gearId, recipe.customSteps, recipe.prepChoices]) : '';
  const lastSig = useRef({ id: recipe?.id, sig: recipeSig });
  const staleRecipe = useRef(false);
  const timerStarted = useRef(false);
  useEffect(() => {
    const prev = lastSig.current;
    lastSig.current = { id: recipe?.id, sig: recipeSig };
    // A different recipe is handled by the reset above; only edits of the same one count here
    if (!recipe || prev.id !== recipe.id || prev.sig === recipeSig) return;
    if (timerStarted.current || phase === 'taste') { staleRecipe.current = true; return; }
    setSetupState(setupFrom(recipe, rigFor(recipe, gearProfiles, method)));
  }, [recipeSig, recipe?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [overlay, setOverlay] = useState<null | 'change' | 'picker' | 'rig'>(null);
  const [section, setSection] = useState<ChangeSection | undefined>(undefined);
  const [confirmSwitch, setConfirmSwitch] = useState<null | { r: Recipe; gearId?: string }>(null);
  const [restartAsk, setRestartAsk] = useState(false);
  const [finished, setFinished] = useState<{ stepTimes: StepTime[]; totalSec: number } | null>(null);
  const [pendingSteps, setPendingSteps] = useState<BrewStep[] | null>(null);

  const baseSteps: BrewStep[] = recipe ? setup?.stepsOverride ?? stepsFor(recipe, method) : [];
  const steps = recipe && setup ? scaleSteps(baseSteps, setup.water / (recipe.yieldGrams || setup.water || 1)) : baseSteps;
  const timer = useBrewTimer(steps);

  const history = useMemo(() => (recipe ? sessions.filter((s) => s.recipeId === recipe.id) : []), [sessions, recipe]);

  // A different recipe ends whatever brew was in progress (switches are confirmed before this)
  const firstRecipe = useRef(true);
  useEffect(() => {
    if (firstRecipe.current) { firstRecipe.current = false; return; }
    timer.reset();
    setFinished(null);
    setPhase('brew');
  }, [recipe?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Restart ----
  const doRestart = useCallback(() => {
    timer.reset();
    setRestartAsk(false);
    if (staleRecipe.current && recipe) { staleRecipe.current = false; setSetupState(setupFrom(recipe, rigFor(recipe, gearProfiles, method))); }
  }, [timer, recipe, gearProfiles, method]);

  // ---- Bells: one ring when a step ends, a double ring when the last step ends ----
  const { settings } = useSettings();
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

  // ---- Voice control ----
  const live = useRef({ timer, restartAsk, finish: () => {}, doRestart });
  const voice = useVoiceControl((cmd) => {
    const L = live.current;
    switch (cmd.kind) {
      case 'start': L.timer.start(); return 'Heard: start brew ✓';
      case 'pause': L.timer.pause(); return 'Heard: stop brew · paused ✓';
      case 'finish': L.finish(); return 'Heard: finish brew ✓';
      case 'next': L.timer.next(); return 'Heard: next step ✓';
      case 'add': L.timer.addTime(cmd.seconds); return `Heard: add ${cmd.seconds} seconds ✓`;
      case 'restart': setRestartAsk(true); return 'Heard: restart · say “Yes” to confirm';
      case 'yes': if (L.restartAsk) { L.doRestart(); return 'Restarted ✓ · say “Start brew” when ready'; } return null;
      case 'no': if (L.restartAsk) { setRestartAsk(false); return 'Keep brewing ✓'; } return null;
    }
    return null;
  }, 'Listening: say “Start brew”, “Stop brew”, “Add 5 seconds”, “Next step” or “Restart”');
  const voiceOn = voice.on;

  useEffect(() => {
    onState(phase === 'taste' ? 'tasting' : timer.started ? 'running' : 'ready');
  }, [phase, timer.started, onState]);

  // Android back: leave sub-screens first; a running brew is never dropped by Back.
  useEffect(() => {
    if (!visible) return;
    return onBack(() => {
      if (overlay) { setOverlay(null); return true; }
      if (phase === 'prep' || phase === 'steps') { setPhase('brew'); return true; }
      return false;
    });
  }, [visible, phase, overlay]);

  if (!recipe || !setup) {
    return (
      <div className={visible ? 'p-8 max-w-lg' : 'hidden'}>
        <h1 className="text-[28px] font-extrabold">No recipe to brew yet</h1>
        <p className="text-mute mt-2 text-[15px]">Add a recipe in Recipes, then come back here to run it.</p>
        <Btn variant="primary" className="mt-5" onClick={() => onGoTo('recipes')}>Open Recipes</Btn>
      </div>
    );
  }

  const mode = modeFor(recipe.category, method);
  const m: BrewModel = {
    recipe,
    lot: lotFor(recipe, recipes),
    mode,
    method,
    methodName: methodLabel(recipe.category, method),
    steps,
    setup,
    setSetup,
    bean: beans.find((b) => b.id === setup.beanId),
    gear,
    water: waterProfiles.find((w) => w.id === setup.waterProfileId),
    timer,
    history,
    brewNumber: history.length + 1,
    open: (v, sec) => { if (v === 'change' || v === 'picker' || v === 'rig') { setSection(sec); setOverlay(v); } else setPhase(v); },
    switchTo: (r, gearId) => (timer.started || phase === 'taste' ? setConfirmSwitch({ r, gearId }) : doSwitch(r, gearId)),
    askRestart: () => setRestartAsk(true),
    voice: { on: voice.on, busy: voice.busy, toggle: voice.toggle },
    finish: () => {
      const stepTimes = timer.finish();
      setFinished({ stepTimes, totalSec: timer.elapsedSec });
      setPhase('taste');
    },
  };

  live.current = { timer, restartAsk, finish: m.finish, doRestart };

  function doSwitch(r: Recipe, gearId?: string) {
    if (r.id === recipe!.id) { if (gearId) setSetup((s) => ({ ...s, gearId })); return; }
    pendingGear.current = gearId;
    setSelectedRecipeForBrew(r);
  }

  const saveSteps = (list: BrewStep[], target: SaveTarget) => {
    if (target === 'once') setSetup((s) => ({ ...s, stepsOverride: list }));
    else if (target === 'update') {
      updateRecipe(recipe.id, { customSteps: list });
      setSetup((s) => ({ ...s, stepsOverride: undefined }));
    } else {
      // "My version" gets a name first (unique, editable)
      setPendingSteps(list);
      return;
    }
    setPhase('brew');
  };

  const side = layout !== 'simple';

  return (
    <div className={visible ? 'h-full' : 'hidden'}>
      {phase === 'brew' && <RunningView m={m} layout={layout} />}
      {phase === 'prep' && <PrepView m={m} layout={layout} onOpenGear={() => onOpenGear(m.method?.parent ?? recipe.category)} onBack={() => setPhase('brew')} onDone={() => { setPhase('brew'); if (!timer.started) timer.start(); }} />}
      {phase === 'steps' && <StepEditor m={m} layout={layout} onCancel={() => setPhase('brew')} onSave={saveSteps} />}
      {phase === 'taste' && finished && (
        <TasteView m={m} layout={layout} stepTimes={finished.stepTimes} totalSec={finished.totalSec}
          onDone={() => { timer.reset(); setFinished(null); setPhase('brew'); staleRecipe.current = false; setResetToken((t) => t + 1); }} />
      )}
      {pendingSteps && (
        <SaveRecipeSheet title="Save as my version" current={{ ...recipe, title: `${recipe.title} (my version)` }} canUpdate={false} side={side}
          onClose={() => setPendingSteps(null)}
          onSave={(name) => {
            const { id, createdAt, updatedAt, isAdHoc, ...rest } = recipe;
            const mine = addRecipe({ ...rest, title: name, customSteps: pendingSteps, baseRecipeId: recipe.baseRecipeId || id, isDefault: false });
            setSelectedRecipeForBrew(mine);
            setPendingSteps(null);
            setPhase('brew');
          }} />
      )}
      {overlay === 'rig' && <RigSheet m={m} side={side} onClose={() => setOverlay(null)} onOpenGear={() => { setOverlay(null); onOpenGear(m.method?.parent ?? recipe.category); }} />}
      {restartAsk && (
        <Sheet side={false} title="Restart this brew?" sub="Time, step times and +5 s extensions reset. Your prep and dose, grind and temperature changes stay." onClose={() => setRestartAsk(false)}
          footer={<><Btn className="flex-1" onClick={() => setRestartAsk(false)}>Keep brewing</Btn><Btn variant="primary" className="flex-1" onClick={doRestart}><RotateCcw className="w-5 h-5" />Restart</Btn></>}>
          <p className="text-[14.5px]">The timer goes back to step 1 and waits until you tap <b>Start brew</b>{voiceOn ? ' or say “Start brew”' : ''}.</p>
        </Sheet>
      )}
      {voice.ui}
      {overlay === 'change' && <ChangeSheet key={recipe.id} m={m} side={side} section={section} onClose={() => setOverlay(null)} onOpenGear={() => { setOverlay(null); onOpenGear(m.method?.parent ?? recipe.category); }} />}
      {overlay === 'picker' && <RecipePicker m={m} side={side} onPick={(r, g) => m.switchTo(r, g)} onClose={() => setOverlay(null)} />}
      {confirmSwitch && (
        <Sheet side={false} title="A brew is in progress" sub={`${m.methodName} · ${F.clock(timer.elapsedSec)}${phase === 'taste' ? ' · waiting to be tasted' : ''}`} onClose={() => setConfirmSwitch(null)}
          footer={<><Btn className="flex-1" onClick={() => setConfirmSwitch(null)}>Keep brewing</Btn><Btn variant="primary" className="flex-1" onClick={() => { doSwitch(confirmSwitch.r, confirmSwitch.gearId); setConfirmSwitch(null); }}>Switch</Btn></>}>
          <p className="text-[14.5px] leading-snug">Switch to <b>{confirmSwitch.r.title}</b>? The current brew ends without saving.</p>
        </Sheet>
      )}
    </div>
  );
};
