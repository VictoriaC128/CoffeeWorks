import React from 'react';
import { useSettings } from '../settings/SettingsContext';
import { PHOTO_CREDIT, LICENCE_URL } from './GrindRuler';

/** Easy / Pro switch. Same data underneath; only the screens change. */
export const ModePicker: React.FC = () => {
  const { settings, setMode } = useSettings();
  const opts = [
    { id: 'easy' as const, name: 'Easy', note: 'Simple steps, plain words, one button at a time.' },
    { id: 'pro' as const, name: 'Pro', note: 'Every variable: flow, ppm, puck prep, step editor, dial-in.' },
  ];
  return (
    <div className="grid grid-cols-2 border border-ink" role="radiogroup" aria-label="How much detail">
      {opts.map((o, i) => {
        const on = settings.mode === o.id;
        return (
          <button key={o.id} type="button" role="radio" aria-checked={on} onClick={() => setMode(o.id)}
            className={`p-3.5 min-h-[112px] text-left ${i ? 'border-l border-ink' : ''} ${on ? 'bg-ink text-paper' : ''}`}>
            <b className="block text-[19px]">{o.name}{on ? ' ✓' : ''}</b>
            <small className="block text-[13px] leading-snug mt-1 opacity-85">{o.note}</small>
          </button>
        );
      })}
    </div>
  );
};

export const Credits: React.FC = () => (
  <div className="text-[13px] leading-snug">
    <p><b>Grind size photos</b>: Alorin, via Wikimedia Commons, cropped. Licensed under{' '}
      <a href={LICENCE_URL} target="_blank" rel="noreferrer" className="underline">CC BY 4.0</a>.</p>
    <p className="text-mute mt-1">{PHOTO_CREDIT}</p>
    <p className="mt-2"><b>Fonts</b>: Archivo, Atkinson Hyperlegible, Lexend, Space Grotesk and Fredoka, under the SIL Open Font License.</p>
  </div>
);
