import React, { useState } from 'react';
import { ChevronDown, Plus } from 'lucide-react';
import { useCoffee } from '../../context/CoffeeContext';
import { useSettings } from '../../settings/SettingsContext';
import { hardness, text } from '../../settings/format';
import { WaterType } from '../../types/coffee';
import { Btn } from '../../brew/ui';
import { InfoTip } from '../../brew/InfoTip';
import { Field, INPUT, SELECT, SectionHead, StepHead } from './shared';

const TYPES: { value: WaterType; label: string }[] = [
  { value: 'tap', label: 'Tap water' },
  { value: 'filtration_jug', label: 'Filter jug' },
  { value: 'bottled_spring', label: 'Bottled' },
  { value: 'remineralized_ro', label: 'RO + minerals' },
  { value: 'other', label: 'Other' },
];

/** ppm per displayed hardness unit. */
const PPM_PER = { ppm: 1, dh: 17.848, gpg: 17.118 } as const;

/** Step 4: the water used for every favourite method. */
export const StepWater: React.FC<{ selectedId?: string; onSelect: (id: string) => void }> = ({ selectedId, onSelect }) => {
  const { waterProfiles, addWaterProfile } = useCoffee();
  const { settings } = useSettings();
  const hUnit = settings.units.hardness;
  const hLabel = hUnit === 'dh' ? '°dH' : hUnit === 'gpg' ? 'gpg' : 'ppm';

  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [tds, setTds] = useState('');
  const [gh, setGh] = useState('');
  const [kh, setKh] = useState('');
  const [type, setType] = useState<WaterType>('tap');

  const num = (s: string) => {
    const n = parseFloat(s.replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? n : 0;
  };

  const save = () => {
    if (!name.trim()) return;
    const w = addWaterProfile({
      name: name.trim(),
      type,
      countryRegion: 'Your own',
      tdsPpm: Math.round(num(tds)),
      ghPpm: Math.round(num(gh) * PPM_PER[hUnit]),
      khPpm: Math.round(num(kh) * PPM_PER[hUnit]),
      description: 'Your own water profile.',
    });
    onSelect(w.id);
    setAdding(false);
    setName('');
    setTds('');
    setGh('');
    setKh('');
    setType('tap');
  };

  return (
    <>
      <StepHead title="What do you brew with?">
        Pick your water. It is set on the main recipe of each favourite method.
      </StepHead>

      <div role="radiogroup" aria-label="Water" className="border-t border-ink">
        {waterProfiles.map(w => {
          const on = w.id === selectedId;
          return (
            <div key={w.id} className={`flex items-center border-b border-rule ${on ? 'bg-tint' : ''}`}>
              <button
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onSelect(w.id)}
                className="flex-1 min-w-0 flex items-center gap-3 min-h-[60px] py-2 pl-1 pr-2 text-left"
              >
                {/* Radio dot: the one place circles are allowed. */}
                <i
                  aria-hidden
                  className={`w-[18px] h-[18px] shrink-0 border-[1.5px] border-ink rounded-full ${on ? 'bg-[radial-gradient(circle,rgb(var(--ink))_0_4.5px,transparent_5.5px)]' : ''}`}
                />
                <span className="min-w-0">
                  <b className={`block text-[15px] leading-tight ${on ? 'font-extrabold' : 'font-bold'}`}>{w.name}</b>
                  <span className="block text-[12.5px] text-mute num">
                    TDS {Math.round(w.tdsPpm)} ppm · GH {text(hardness(w.ghPpm, settings.units))}
                    {w.countryRegion ? ` · ${w.countryRegion}` : ''}
                  </span>
                </span>
              </button>
              {w.description && (
                <span className="shrink-0 pr-4">
                  <InfoTip title={w.name}>{w.description}</InfoTip>
                </span>
              )}
            </div>
          );
        })}
      </div>

      <section className="mt-6">
        {!adding ? (
          <Btn className="w-full sm:w-auto" onClick={() => setAdding(true)}>
            <Plus className="w-5 h-5" strokeWidth={2.5} aria-hidden />
            Add your own water
          </Btn>
        ) : (
          <>
            <SectionHead title="Your own water" note="From the bottle label or your water report" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Field label="Name" className="col-span-2 sm:col-span-4">
                <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Home filter jug" className={INPUT} />
              </Field>
              <Field label="TDS · ppm">
                <input type="number" inputMode="decimal" min={0} value={tds} onChange={e => setTds(e.target.value)} className={`${INPUT} num font-semibold`} />
              </Field>
              <Field label={`GH · ${hLabel}`}>
                <input type="number" inputMode="decimal" min={0} value={gh} onChange={e => setGh(e.target.value)} className={`${INPUT} num font-semibold`} />
              </Field>
              <Field label={`KH · ${hLabel}`}>
                <input type="number" inputMode="decimal" min={0} value={kh} onChange={e => setKh(e.target.value)} className={`${INPUT} num font-semibold`} />
              </Field>
              <Field label="Type">
                <span className="relative block">
                  <select value={type} onChange={e => setType(e.target.value)} className={SELECT}>
                    {TYPES.map(t => (
                      <option key={t.value} value={t.value}>{t.label}</option>
                    ))}
                  </select>
                  <ChevronDown className="w-5 h-5 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden />
                </span>
              </Field>
            </div>
            <p className="text-[12.5px] text-mute mt-2">
              <InfoTip title="GH and KH" label="What are GH and KH?" className="text-[12.5px] font-semibold">
                GH (general hardness) is the calcium and magnesium that pull flavour out of the coffee. KH (carbonate
                hardness) buffers acidity: high KH makes coffee flat, very low KH makes it sharp.
              </InfoTip>
            </p>
            <div className="flex gap-2.5 mt-3">
              <Btn size="md" className="!min-h-[48px]" onClick={() => setAdding(false)}>Cancel</Btn>
              <Btn size="md" className="!min-h-[48px] flex-1 sm:flex-none" onClick={save} disabled={!name.trim()}>
                Save and use this water
              </Btn>
            </div>
          </>
        )}
      </section>
    </>
  );
};
