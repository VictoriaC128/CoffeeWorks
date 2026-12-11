import React from 'react';
import { useSettings, THEMES, FONTS, Units } from '../settings/SettingsContext';
import { Segmented } from '../brew/ui';
import { ModePicker, Credits } from './ModePicker';

const UNITS: { key: keyof Units; label: string; options: { value: string; label: string }[] }[] = [
  { key: 'coffee', label: 'Coffee', options: [{ value: 'g', label: 'g' }, { value: 'oz', label: 'oz' }] },
  { key: 'water', label: 'Water', options: [{ value: 'ml', label: 'ml' }, { value: 'oz', label: 'fl oz' }] },
  { key: 'temp', label: 'Temperature', options: [{ value: 'c', label: '°C' }, { value: 'f', label: '°F' }] },
];

/** Easy mode's Settings: a short list, one line each. */
export const EasySettings: React.FC<{ onOpenSetup: () => void }> = ({ onOpenSetup }) => {
  const { settings, setUnit, setFlag, setTheme, setFont } = useSettings();
  const u = settings.units;
  const h3 = 'label-caps px-5 pt-5 pb-2';
  const row = 'flex items-center justify-between gap-3 px-5 min-h-[60px] py-2 border-b border-rule text-[16px] font-semibold';
  return (
    <div className="pb-6">
      <h1 className="px-5 pt-5 text-[28px] font-extrabold">Settings</h1>
      <div className={h3}>How much detail?</div>
      <div className="px-5"><ModePicker /></div>

      <div className={h3}>Brewing</div>
      <div className={row}>Bell at each step
        <Segmented label="Bell at each step" value={settings.stepBell ? 'on' : 'off'} onChange={(v) => setFlag('stepBell', v === 'on')} options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} />
      </div>
      <div className={row}><span>Ask before voice uses mobile data</span>
        <Segmented label="Mobile data warning" value={settings.voiceDataWarning ? 'on' : 'off'} onChange={(v) => setFlag('voiceDataWarning', v === 'on')} options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} />
      </div>

      <div className={h3}>Units</div>
      {UNITS.map((r) => (
        <div key={r.key} className={row}>{r.label}
          <Segmented label={r.label} value={u[r.key] as string} options={r.options} onChange={(v) => setUnit(r.key, v as never)} />
        </div>
      ))}

      <div className={h3}>Colour</div>
      <div className="px-5 grid grid-cols-5 gap-2" role="radiogroup" aria-label="Colour theme">
        {THEMES.map((t) => (
          <button key={t.id} type="button" role="radio" aria-checked={settings.theme === t.id} onClick={() => setTheme(t.id)} aria-label={t.name}
            className={`h-14 flex flex-col items-center justify-end pb-1 text-[11px] font-bold ${settings.theme === t.id ? 'border-[3px] border-ink' : 'border border-rule'}`}
            style={{ background: t.swatch[0], color: t.swatch[1] }}>{t.name}</button>
        ))}
      </div>
      <div className={h3}>Font</div>
      <div className="px-5 grid grid-cols-5 gap-2" role="radiogroup" aria-label="Font">
        {FONTS.map((f) => (
          <button key={f.id} type="button" role="radio" aria-checked={settings.font === f.id} onClick={() => setFont(f.id)} aria-label={f.name}
            className={`h-14 flex flex-col items-center justify-center ${settings.font === f.id ? 'border-[3px] border-ink' : 'border border-rule'}`} style={{ fontFamily: f.family }}>
            <span className="text-[22px] font-bold leading-none">Aa</span><span className="text-[10px] mt-1 truncate max-w-full px-1">{f.name}</span>
          </button>
        ))}
      </div>

      <div className={h3}>More</div>
      <button type="button" onClick={onOpenSetup} className={`${row} w-full text-left`}>Set up again <span aria-hidden>›</span></button>
      <div className="px-5 pt-4"><div className="label-caps mb-1.5">Credits</div><Credits /></div>
    </div>
  );
};
