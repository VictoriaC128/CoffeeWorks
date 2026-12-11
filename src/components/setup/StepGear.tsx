import React from 'react';
import { ChevronDown } from 'lucide-react';
import { useCoffee } from '../../context/CoffeeContext';
import { CategoryToolSelections, CoffeeCategory, GearProfile } from '../../types/coffee';
import { MODES } from '../../brew/modes';
import { InfoTip } from '../../brew/InfoTip';
import { DropdownOption, SmartDropdownWithOthers } from '../SmartDropdownWithOthers';
import {
  ESPRESSO_BASKET_OPTIONS,
  ESPRESSO_MACHINE_OPTIONS,
  FILTER_DRIPPER_OPTIONS,
  FILTER_PAPER_OPTIONS,
  GRINDER_OPTIONS,
  PORTAFILTER_OPTIONS,
} from '../../data/dropdownCatalog';
import { CheckRow, Field, INPUT, METHOD_INFO, SELECT, SectionHead, StepHead, withCurrent } from './shared';

type TamperType = GearProfile['puckPrep']['tamperType'];

/** What the wizard edits for one method's rig. */
export interface RigDraft {
  name: string;
  /** Machine or brewer (machineModel); filter keeps its kettle here untouched. */
  machine: string;
  /** Filter only (dripperModel). */
  dripper: string;
  grinder: string;
  basket: string;
  portafilter: string;
  wdt: boolean;
  tamper: TamperType;
  puckScreen: boolean;
  paper: string;
  negotiator: boolean;
}

export const isPressure = (c: CoffeeCategory) => c === 'espresso' || c === 'manual_lever';

const TAMPERS: { value: TamperType; label: string }[] = [
  { value: 'calibrated_30lb', label: 'Spring tamper, 30 lb' },
  { value: 'calibrated_25lb', label: 'Spring tamper, 25 lb' },
  { value: 'traditional_flat', label: 'Flat hand tamper' },
  { value: 'force_tamper', label: 'Force Tamper (impact)' },
  { value: 'electronic_puqpress', label: 'Puqpress (automatic)' },
  { value: 'other', label: 'Other' },
];

const LEVER_OPTIONS: DropdownOption[] = [
  { label: 'Flair 58+ (Electric Chamber)', value: 'Flair 58+' },
  { label: 'Flair 58x (Non-Electric)', value: 'Flair 58x' },
  { label: 'Flair Pro 3 / Classic', value: 'Flair Pro 3' },
  { label: 'Cafelat Robot (Manual Lever with Gauge)', value: 'Cafelat Robot' },
  { label: 'Odyssey Argos (Spring / Direct Lever)', value: 'Odyssey Argos' },
  { label: 'La Pavoni Europiccola / Professional', value: 'La Pavoni' },
  { label: 'Wacaco Picopresso (Handheld 18 bar)', value: 'Wacaco Picopresso' },
];
const MOKA_OPTIONS: DropdownOption[] = [
  { label: 'Bialetti Moka Express Classic', value: 'Bialetti Moka Express' },
  { label: 'Bialetti Brikka (Crema Valve)', value: 'Bialetti Brikka' },
  { label: '9Barista Twin Boiler 9-Bar Stovetop', value: '9Barista Stovetop' },
  { label: 'Alessi Pulcina', value: 'Alessi Pulcina' },
];
const IMMERSION_OPTIONS: DropdownOption[] = [
  { label: 'AeroPress Clear (Upright / Inverted)', value: 'AeroPress Clear' },
  { label: 'AeroPress Original / XL / Go', value: 'AeroPress Go' },
  { label: 'French Press', value: 'French Press' },
  { label: 'Hario Switch (Immersion Valve)', value: 'Hario Switch' },
  { label: 'Clever Dripper', value: 'Clever Dripper' },
];
const KOPI_OPTIONS: DropdownOption[] = [
  { label: 'Long-Spout Kettle + Flannel Pull Sock', value: 'Traditional Pull Sock' },
  { label: 'Kopi Sock Stand + Enamel Pot', value: 'Kopi Sock Stand' },
];

const MACHINE: Record<CoffeeCategory, { label: string; options: DropdownOption[]; group: string }> = {
  espresso: { label: 'Espresso machine', options: ESPRESSO_MACHINE_OPTIONS, group: 'machines' },
  manual_lever: { label: 'Lever machine', options: LEVER_OPTIONS, group: 'machines' },
  moka_stovetop: { label: 'Stovetop pot', options: MOKA_OPTIONS, group: 'machines' },
  filter: { label: 'Dripper', options: FILTER_DRIPPER_OPTIONS, group: 'drippers' },
  immersion: { label: 'Brewer / dripper', options: IMMERSION_OPTIONS, group: 'machines' },
  singaporean_kopi: { label: 'Kettle & sock', options: KOPI_OPTIONS, group: 'machines' },
  other: { label: 'Brewer', options: [], group: 'machines' },
};

const DEFAULTS: Record<CoffeeCategory, Partial<RigDraft>> = {
  espresso: { name: 'Home espresso', machine: 'Lelit Bianca V3', grinder: 'Lagom P64', basket: 'WAFO Spirit', portafilter: 'MHW-3BOMBER 58mm Bottomless', wdt: true, tamper: 'calibrated_30lb', puckScreen: true },
  manual_lever: { name: 'Lever', machine: 'Flair 58+', grinder: 'Zerno Z1', basket: 'N/A', portafilter: 'N/A', wdt: true, tamper: 'calibrated_30lb', puckScreen: true },
  moka_stovetop: { name: 'Moka pot', machine: 'Bialetti Moka Express', grinder: '1Zpresso J-Ultra' },
  filter: { name: 'Pour-over', machine: 'Gooseneck kettle', dripper: 'Hario V60 Ceramic', grinder: 'Fellow Ode Gen 2', paper: 'Sibarist FAST Cone' },
  immersion: { name: 'AeroPress', machine: 'AeroPress Clear', grinder: 'Comandante C40 MK4' },
  singaporean_kopi: { name: 'Kopi station', machine: 'Traditional Pull Sock', grinder: 'Baratza Encore ESP' },
  other: { name: 'My rig', machine: '', grinder: '' },
};

const BLANK: RigDraft = {
  name: '', machine: '', dripper: '', grinder: '', basket: 'N/A', portafilter: 'N/A',
  wdt: false, tamper: 'traditional_flat', puckScreen: false, paper: 'N/A', negotiator: false,
};

const orNA = (v?: string) => (v && v.trim() ? v : 'N/A');
const fromNA = (v: string) => (v === 'N/A' || !v.trim() ? undefined : v);

export function draftFromRig(g: GearProfile): RigDraft {
  return {
    name: g.name,
    machine: g.machineModel || '',
    dripper: g.dripperModel || '',
    grinder: g.grinderModel || '',
    basket: orNA(g.basketType),
    portafilter: orNA(g.portafilter),
    wdt: !!g.puckPrep?.wdt,
    tamper: g.puckPrep?.tamperType ?? 'traditional_flat',
    puckScreen: !!g.puckPrep?.puckScreen,
    paper: orNA(g.filterPaperType),
    negotiator: !!g.usesNegotiator,
  };
}

/** Sensible starting rig: method defaults, with the machine and grinder last used for it. */
export function defaultDraft(c: CoffeeCategory, last?: CategoryToolSelections): RigDraft {
  const d = { ...BLANK, ...DEFAULTS[c] };
  if (c === 'filter') {
    if (last?.dripperModel) d.dripper = last.dripperModel;
    if (last?.filterPaperType) d.paper = last.filterPaperType;
  } else if (last?.machineModel) d.machine = last.machineModel;
  if (last?.grinderModel) d.grinder = last.grinderModel;
  return d;
}

/** Rig fields to save from a draft, merged over the existing rig when there is one. */
export function rigFromDraft(c: CoffeeCategory, d: RigDraft, existing?: GearProfile): Omit<GearProfile, 'id'> {
  const basePrep: GearProfile['puckPrep'] = existing?.puckPrep ?? {
    wdt: false, distributor: false, tamperType: 'traditional_flat', puckScreen: false, bottomPaperFilter: false, topPaperFilter: false,
  };
  const { id: _id, ...rest } = existing ?? ({} as GearProfile);
  void _id;
  const rig: Omit<GearProfile, 'id'> = {
    ...rest,
    name: d.name.trim() || `${MODES[c].label} rig`,
    category: c,
    machineModel: c === 'filter' ? existing?.machineModel || d.machine || 'Gooseneck kettle' : d.machine,
    grinderModel: d.grinder,
    puckPrep: isPressure(c) ? { ...basePrep, wdt: d.wdt, tamperType: d.tamper, puckScreen: d.puckScreen } : basePrep,
  };
  if (isPressure(c)) {
    rig.basketType = fromNA(d.basket);
    rig.portafilter = fromNA(d.portafilter);
  }
  if (c === 'filter') {
    rig.dripperModel = fromNA(d.dripper);
    rig.filterPaperType = fromNA(d.paper);
    rig.usesNegotiator = d.negotiator;
  }
  return rig;
}

/** Step 2: one rig per favourite method, shown one at a time. */
export const StepGear: React.FC<{
  category?: CoffeeCategory;
  index: number;
  total: number;
  draft?: RigDraft;
  hasRig: boolean;
  onChange: (d: RigDraft) => void;
}> = ({ category, index, total, draft, hasRig, onChange }) => {
  const { customVariables } = useCoffee();

  if (!category || !draft) {
    return <StepHead title="Set up your gear">No methods picked yet. Go back to choose one, or skip to beans.</StepHead>;
  }

  const m = MODES[category];
  const info = METHOD_INFO[category];
  const mach = MACHINE[category];
  const set = <K extends keyof RigDraft>(k: K) => (v: RigDraft[K]) => onChange({ ...draft, [k]: v });
  const saved = (group: string) => customVariables[group] || [];
  const machineKey: 'dripper' | 'machine' = category === 'filter' ? 'dripper' : 'machine';

  return (
    <>
      <StepHead title={`Your ${info.name.toLowerCase()} rig`}>
        {hasRig
          ? 'This is the rig you have for it now. Change anything that is wrong, or tap Looks right.'
          : 'Pick what you use. Recipes for this method will use this rig.'}
      </StepHead>

      <div className={`flex items-center gap-3 px-4 min-h-[56px] ${m.bg} ${m.on}`}>
        <span className="label-caps !text-current opacity-90 num">
          Rig {index + 1} of {total}
        </span>
        <span className="text-[18px] font-extrabold leading-tight">{info.name}</span>
      </div>

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Rig name" className="sm:col-span-2">
          <input
            type="text"
            value={draft.name}
            onChange={e => set('name')(e.target.value)}
            placeholder={`e.g. Home ${m.label.toLowerCase()}`}
            className={INPUT}
          />
        </Field>
        <SmartDropdownWithOthers
          label={mach.label}
          value={draft[machineKey]}
          onChange={set(machineKey)}
          options={withCurrent(mach.options, draft[machineKey], saved(mach.group))}
          customVariableGroup={mach.group}
        />
        <SmartDropdownWithOthers
          label="Grinder"
          value={draft.grinder}
          onChange={set('grinder')}
          options={withCurrent(GRINDER_OPTIONS, draft.grinder, saved('grinders'))}
          customVariableGroup="grinders"
        />
      </div>

      {isPressure(category) && (
        <section className="mt-6">
          <SectionHead title="Basket & puck prep" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SmartDropdownWithOthers
              label="Basket"
              value={draft.basket}
              onChange={set('basket')}
              options={withCurrent(ESPRESSO_BASKET_OPTIONS, draft.basket, saved('baskets'))}
              customVariableGroup="baskets"
            />
            <SmartDropdownWithOthers
              label="Portafilter"
              value={draft.portafilter}
              onChange={set('portafilter')}
              options={withCurrent(PORTAFILTER_OPTIONS, draft.portafilter, saved('portafilters'))}
              customVariableGroup="portafilters"
            />
            <Field label="Tamper" className="sm:col-span-2">
              <span className="relative block">
                <select value={draft.tamper} onChange={e => set('tamper')(e.target.value as TamperType)} className={SELECT}>
                  {TAMPERS.map(t => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
                <ChevronDown className="w-5 h-5 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden />
              </span>
            </Field>
          </div>
          <div className="mt-3 border-t border-rule">
            <CheckRow checked={draft.wdt} onChange={set('wdt')} label="WDT" sub="Needle tool to break up clumps" />
            <CheckRow checked={draft.puckScreen} onChange={set('puckScreen')} label="Puck screen" sub="Metal screen on top of the puck" />
          </div>
        </section>
      )}

      {category === 'filter' && (
        <section className="mt-6">
          <SectionHead title="Paper & inserts" />
          <SmartDropdownWithOthers
            label="Filter paper"
            value={draft.paper}
            onChange={set('paper')}
            options={withCurrent(FILTER_PAPER_OPTIONS, draft.paper, saved('papers'))}
            customVariableGroup="papers"
          />
          <div className="mt-3 border-t border-rule">
            <CheckRow checked={draft.negotiator} onChange={set('negotiator')} label="Orea Negotiator" sub="Zero-bypass insert" />
          </div>
          <p className="mt-2 text-[12.5px] text-mute">
            <InfoTip title="Orea Negotiator" label="What is a Negotiator?" className="text-[12.5px] font-semibold">
              An insert for Orea drippers that stops water running past the coffee bed (bypass), so more of it goes
              through the coffee. Leave it off if you do not have one.
            </InfoTip>
          </p>
        </section>
      )}

      <p className="mt-5 text-[12.5px] text-mute">
        Missing a brand? Tap the pencil next to a list to type your own; it is kept for next time.
      </p>
    </>
  );
};
