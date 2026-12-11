import React from 'react';
import { Check } from 'lucide-react';
import { CoffeeCategory } from '../../types/coffee';
import { DropdownOption } from '../SmartDropdownWithOthers';

export const INPUT = 'w-full h-12 border border-rule bg-paper px-3 text-[15px] text-ink focus:border-ink';
export const SELECT = 'w-full h-12 appearance-none border border-ink bg-paper pl-3 pr-10 text-[15px] font-semibold text-ink';

/** Labelled form field: the label sits above the control. */
export const Field: React.FC<{ label: string; children: React.ReactNode; className?: string; hint?: React.ReactNode }> = ({
  label,
  children,
  className = '',
  hint,
}) => (
  <label className={`block ${className}`}>
    <span className="label-caps block mb-1">{label}</span>
    {children}
    {hint && <span className="block text-[12.5px] text-mute mt-1 leading-snug">{hint}</span>}
  </label>
);

/** Ruled on/off row with a 52px target. */
export const CheckRow: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; sub?: string }> = ({
  checked,
  onChange,
  label,
  sub,
}) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="w-full grid grid-cols-[24px_1fr] gap-3 items-center min-h-[52px] py-2 border-b border-rule text-left active:bg-tint"
  >
    <i aria-hidden className={`w-6 h-6 border-[1.5px] border-ink flex items-center justify-center ${checked ? 'bg-ink text-paper' : ''}`}>
      {checked && <Check className="w-4 h-4" strokeWidth={3} />}
    </i>
    <span className="min-w-0">
      <b className="block text-[14.5px] leading-tight">{label}</b>
      {sub && <small className="block text-[12.5px] text-mute leading-snug">{sub}</small>}
    </span>
  </button>
);

/** Step heading inside the scrolling body. */
export const StepHead: React.FC<{ title: string; children?: React.ReactNode }> = ({ title, children }) => (
  <div className="mb-4">
    <h3 className="text-[21px] font-black tracking-[-0.015em] leading-tight">{title}</h3>
    {children && <p className="text-[14px] text-mute mt-1 leading-snug">{children}</p>}
  </div>
);

/** Ruled section heading. */
export const SectionHead: React.FC<{ title: string; note?: string }> = ({ title, note }) => (
  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-ink pb-1.5 mb-3">
    <h4 className="text-[16px] font-extrabold">{title}</h4>
    {note && <span className="text-[12.5px] text-mute">{note}</span>}
  </div>
);

const isNA = (v: string) => !v || v === 'N/A' || v === 'None' || v === 'none';

/**
 * Keeps a saved value visible in a dropdown even when it is not in the catalogue
 * (older rigs store full names such as "Option-O Lagom P64 (Mizen Burrs)").
 */
export function withCurrent(options: DropdownOption[], value: string, saved: string[] = []): DropdownOption[] {
  if (isNA(value) || options.some(o => o.value === value) || saved.includes(value)) return options;
  return [{ label: value, value, group: 'Your rig' }, ...options];
}

/** Today as YYYY-MM-DD in local time (toISOString would give yesterday east of UTC before 8 am). */
export function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Whole days since a YYYY-MM-DD roast date, counted in local time. */
export function daysOffRoast(roastDate: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(roastDate);
  if (!m) return 0;
  const roast = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((today.getTime() - roast.getTime()) / 86400000));
}

/** Name and longer description of each main method, for tiles and pop-ups. */
export const METHOD_INFO: Record<CoffeeCategory, { name: string; about: string }> = {
  espresso: {
    name: 'Espresso',
    about: 'Benchtop machines: flow control, pressure profiles, precision baskets, spring tampers and puck screens.',
  },
  manual_lever: {
    name: 'Lever & portable',
    about: 'Flair 58, Cafelat Robot, Odyssey Argos, Picopresso: you make the pressure by hand.',
  },
  moka_stovetop: {
    name: 'Moka & stovetop',
    about: 'Classic Moka Express, Bialetti Brikka with its crema valve, and the 9Barista stovetop espresso maker.',
  },
  filter: {
    name: 'Filter',
    about: 'Pour-over drippers such as V60, Orea, UFO, Kalita and Chemex, with timed pours to a target weight.',
  },
  immersion: {
    name: 'Immersion',
    about: 'AeroPress (upright or inverted), French press, Hario Switch and Clever: steep, then press or drain.',
  },
  singaporean_kopi: {
    name: 'Kopi',
    about: 'Traditional Singaporean kopi: wok-roasted beans pulled through a cloth sock, with condensed or evaporated milk.',
  },
  other: {
    name: 'Your own methods',
    about: 'Siphon, cold brew, Turkish and anything else you set up yourself.',
  },
};
