import React from 'react';
import { ChevronDown, Plus } from 'lucide-react';
import { Bean, ProcessMethod, RoastLevel } from '../../types/coffee';
import { Btn } from '../../brew/ui';
import { Field, INPUT, SELECT, SectionHead, StepHead, daysOffRoast, localToday } from './shared';

export interface BeanDraft {
  name: string;
  roaster: string;
  origin: string;
  process: ProcessMethod;
  roast: RoastLevel;
  roastDate: string;
  yourNotes: string;
  bagNotes: string;
}

export const blankBean = (): BeanDraft => ({
  name: '',
  roaster: '',
  origin: '',
  process: 'washed',
  roast: 'light',
  roastDate: localToday(),
  yourNotes: '',
  bagNotes: '',
});

const PROCESSES: { value: ProcessMethod; label: string }[] = [
  { value: 'washed', label: 'Washed' },
  { value: 'natural', label: 'Natural' },
  { value: 'honey', label: 'Honey / pulped natural' },
  { value: 'anaerobic_fermentation', label: 'Anaerobic' },
  { value: 'carbonic_maceration', label: 'Carbonic maceration' },
  { value: 'thermal_shock', label: 'Thermal shock' },
  { value: 'co_fermented', label: 'Co-fermented' },
  { value: 'traditional_butter_sugar_roast', label: 'Butter / sugar roast (kopi)' },
  { value: 'other', label: 'Other' },
];

const ROASTS: { value: RoastLevel; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'med_light', label: 'Medium-light' },
  { value: 'medium', label: 'Medium' },
  { value: 'med_dark', label: 'Medium-dark' },
  { value: 'dark', label: 'Dark' },
  { value: 'nanyang_wok', label: 'Nanyang wok roast' },
];

const list = (s: string) => s.split(',').map(x => x.trim()).filter(Boolean);

/** Bean fields to save from the form. */
export function beanFromDraft(d: BeanDraft): Omit<Bean, 'id'> {
  return {
    name: d.name.trim(),
    roaster: d.roaster.trim(),
    origin: d.origin.trim(),
    processMethod: d.process,
    roastLevel: d.roast,
    roastDate: d.roastDate || localToday(),
    userNotes: list(d.yourNotes),
    tastingNotes: list(d.bagNotes),
    aroma: '',
  };
}

function Select<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <span className="relative block">
      <select value={value} onChange={e => onChange(e.target.value as T)} className={SELECT}>
        {options.map(o => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <ChevronDown className="w-5 h-5 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden />
    </span>
  );
}

const daysLabel = (d: number) => (d === 0 ? 'Roasted today' : `${d} ${d === 1 ? 'day' : 'days'} off roast`);

/** Step 3: log the beans on the shelf. */
export const StepBeans: React.FC<{
  draft: BeanDraft;
  onDraft: (d: BeanDraft) => void;
  added: Bean[];
  onAdd: () => void;
}> = ({ draft, onDraft, added, onAdd }) => {
  const set = <K extends keyof BeanDraft>(k: K) => (v: BeanDraft[K]) => onDraft({ ...draft, [k]: v });
  const canAdd = draft.name.trim().length > 0;

  return (
    <>
      <StepHead title="Log your current stash of beans.">
        Add the bags you are brewing from now. Only the name is needed; Next saves the one you are typing.
      </StepHead>

      {added.length > 0 && (
        <section className="mb-6">
          <SectionHead title="Added" note={`${added.length} ${added.length === 1 ? 'bean' : 'beans'}`} />
          <ul className="-mt-3">
            {added.map(b => (
              <li key={b.id} className="flex items-baseline gap-3 py-2.5 border-b border-rule">
                <span className="min-w-0 flex-1">
                  <b className="block text-[15px] leading-tight truncate">{b.name}</b>
                  {(b.roaster || b.origin) && (
                    <span className="block text-[12.5px] text-mute truncate">{[b.roaster, b.origin].filter(Boolean).join(' · ')}</span>
                  )}
                </span>
                <span className="shrink-0 text-[13px] font-bold num">{daysLabel(daysOffRoast(b.roastDate))}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {added.length > 0 && <SectionHead title="Another bean" />}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Bean name">
          <input type="text" value={draft.name} onChange={e => set('name')(e.target.value)} placeholder="e.g. Chelchele Washed" className={INPUT} />
        </Field>
        <Field label="Roaster">
          <input type="text" value={draft.roaster} onChange={e => set('roaster')(e.target.value)} placeholder="e.g. Nylon Coffee Roasters" className={INPUT} />
        </Field>
        <Field label="Origin">
          <input type="text" value={draft.origin} onChange={e => set('origin')(e.target.value)} placeholder="e.g. Ethiopia" className={INPUT} />
        </Field>
        <Field label="Process">
          <Select value={draft.process} options={PROCESSES} onChange={set('process')} />
        </Field>
        <Field label="Roast level">
          <Select value={draft.roast} options={ROASTS} onChange={set('roast')} />
        </Field>
        <Field label="Roast date" hint="Freshness and resting days are counted from this date.">
          <input
            type="date"
            value={draft.roastDate}
            max={localToday()}
            onChange={e => set('roastDate')(e.target.value)}
            className={`${INPUT} num font-semibold`}
          />
        </Field>
        <Field label="Your tasting notes" hint="What you taste. Separate with commas." className="sm:col-span-2">
          <input type="text" value={draft.yourNotes} onChange={e => set('yourNotes')(e.target.value)} placeholder="e.g. Peach, jasmine, honey" className={INPUT} />
        </Field>
        <Field label="Notes on the bag" hint="What the roaster prints. Separate with commas." className="sm:col-span-2">
          <input type="text" value={draft.bagNotes} onChange={e => set('bagNotes')(e.target.value)} placeholder="e.g. Bergamot, white peach, black tea" className={INPUT} />
        </Field>
      </div>

      <Btn className="mt-4 w-full sm:w-auto" onClick={onAdd} disabled={!canAdd}>
        <Plus className="w-5 h-5" strokeWidth={2.5} aria-hidden />
        Add another bean
      </Btn>
      <p className="text-[12.5px] text-mute mt-2">You can add a bag photo and read the label later in Beans.</p>
    </>
  );
};
