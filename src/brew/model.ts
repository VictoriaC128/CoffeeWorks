import { Bean, BrewSession, BrewStep, CustomMethod, GearProfile, PrepItem, Recipe, WaterProfile } from '../types/coffee';
import { ModeMeta } from './modes';
import { BrewTimer } from './useBrewTimer';
import { defaultPrep } from './steps';

/** Everything that can differ from the recipe for this one brew. */
export interface BrewSetup {
  dose: number;
  /** grams of water (filter, immersion, kopi) or grams in the cup (espresso, lever, moka) */
  water: number;
  tempC: number;
  grind: string;
  beanId?: string;
  waterProfileId?: string;
  /** Rig used for this brew */
  gearId?: string;
  prep: PrepItem[];
  prepDone: string[];
  /** "This brew only" steps from the step editor */
  stepsOverride?: BrewStep[];
}

export function setupFrom(recipe: Recipe, gear?: GearProfile): BrewSetup {
  return {
    dose: recipe.doseGrams,
    water: recipe.yieldGrams,
    tempC: recipe.waterTempC,
    grind: recipe.grindSetting,
    beanId: recipe.beanId,
    waterProfileId: recipe.waterProfileId,
    gearId: gear?.id,
    prep: mergePrep(defaultPrep(recipe, gear), recipeChoices(recipe)),
    prepDone: [],
  };
}

type Choices = Record<string, { use: boolean; setting?: string }>;

/** The recipe's saved Use/Skip choices (newer prepChoices, or older prepItems snapshots). */
export function recipeChoices(recipe: Recipe): Choices {
  if (recipe.prepChoices) return recipe.prepChoices;
  const out: Choices = {};
  (recipe.prepItems || []).forEach((p) => { out[p.id] = { use: p.use }; });
  return out;
}

/** Live tools from the rig, with the user's Use/Skip choices laid on top. */
export function mergePrep(base: PrepItem[], choices: Choices): PrepItem[] {
  return base.map((p) => (choices[p.id] ? { ...p, use: choices[p.id].use, setting: choices[p.id].setting ?? p.setting } : p));
}

export function choicesFromPrep(prep: PrepItem[]): Choices {
  const out: Choices = {};
  prep.forEach((p) => { out[p.id] = { use: p.use }; });
  return out;
}

/** The rig a recipe brews with: the chosen one, else the recipe's, else the first rig for its method. */
export function rigFor(recipe: Recipe, gear: GearProfile[], method?: CustomMethod, chosenId?: string): GearProfile | undefined {
  const cat = method?.parent ?? recipe.category;
  return gear.find((g) => g.id === chosenId)
    ?? gear.find((g) => g.id === recipe.gearId)
    ?? gear.find((g) => g.category === cat);
}

export type ChangeSection = 'method' | 'gear' | 'bean' | 'grind';

export interface BrewModel {
  recipe: Recipe;
  lot: string;
  mode: ModeMeta;
  /** The user's own method for this recipe, if any */
  method?: CustomMethod;
  /** "Filter · Hario Switch", "Siphon" or the main method label */
  methodName: string;
  steps: BrewStep[];
  setup: BrewSetup;
  setSetup: (fn: (s: BrewSetup) => BrewSetup) => void;
  bean?: Bean;
  gear?: GearProfile;
  water?: WaterProfile;
  timer: BrewTimer;
  /** Sessions of this recipe, newest first */
  history: BrewSession[];
  brewNumber: number;
  open: (view: 'prep' | 'steps' | 'change' | 'picker' | 'rig', section?: ChangeSection) => void;
  /** Switch to another recipe (optionally with a rig); asks first if a brew is in progress */
  switchTo: (r: Recipe, gearId?: string) => void;
  finish: () => void;
  /** Ask to restart (confirm first); the timer then waits for Start brew */
  askRestart: () => void;
  voice: { on: boolean; busy: boolean; toggle: () => void };
}

export function beanAgeDays(bean?: Bean): number | undefined {
  if (!bean?.roastDate) return undefined;
  const d = Math.floor((Date.now() - new Date(bean.roastDate).getTime()) / 86400000);
  return Number.isFinite(d) && d >= 0 ? d : undefined;
}

export type FreshState = 'resting' | 'peak' | 'past';
/** Freshness from the roast date: resting until the bean's degassing days, peak to day 45, then past peak. */
export function freshness(bean?: Bean): { days?: number; state?: FreshState; words: string } {
  const days = beanAgeDays(bean);
  if (days === undefined) return { words: bean ? 'No roast date' : '' };
  const ideal = bean?.degassingDaysIdeal ?? 7;
  if (days < ideal) return { days, state: 'resting', words: `Resting · ready in ${ideal - days} d` };
  if (days <= 45) return { days, state: 'peak', words: days <= 21 ? 'Fresh · best now' : 'Good · drink soon' };
  return { days, state: 'past', words: 'Getting old · past its best' };
}

/** Scale step weights when the barista changes the water/yield for this brew. */
export function scaleSteps(steps: BrewStep[], factor: number): BrewStep[] {
  if (Math.abs(factor - 1) < 0.001) return steps;
  return steps.map((s) => (s.targetWeightGrams ? { ...s, targetWeightGrams: Math.round(s.targetWeightGrams * factor) } : s));
}

/** Words for the finish button per discipline. */
export function finishLabel(category: Recipe['category']) {
  switch (category) {
    case 'espresso':
    case 'manual_lever': return 'Stop shot & taste';
    case 'moka_stovetop': return 'Off heat & taste';
    case 'singaporean_kopi': return 'Serve & taste';
    default: return 'Finish & taste';
  }
}

/** One line of advice for the running screen, from the last brew of this recipe. */
export function runningAdvice(history: BrewSession[], grind: string): string {
  const last = history[0];
  if (!last) return `First brew of this recipe. Taste it at the end and the next brew gets a dial-in suggestion. Grind ${grind}.`;
  const verdict = {
    under_extracted: 'tasted sour or thin',
    balanced: 'tasted balanced',
    over_extracted: 'tasted bitter or dry',
    channeling: 'channelled',
    stalled: 'stalled',
  }[last.sensory.verdict];
  const tip = last.dialInAdvice?.[0] ? ` ${last.dialInAdvice[0].split('. ')[0].replace(/\.$/, '')}.` : '';
  return `Last brew ${verdict}.${tip}`;
}
