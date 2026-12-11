import React from 'react';
import { CoffeeCategory } from '../../types/coffee';
import { MODES, MODE_ORDER } from '../../brew/modes';
import { InfoTip } from '../../brew/InfoTip';
import { METHOD_INFO, StepHead } from './shared';
import { useSettings } from '../../settings/SettingsContext';

/** Step 1: pick favourite methods; tap order is favourite order. */
export const StepBrew: React.FC<{
  favourites: CoffeeCategory[];
  onToggle: (c: CoffeeCategory) => void;
  onSkipSetup?: () => void;
}> = ({ favourites, onToggle, onSkipSetup }) => {
  const { settings, setMode } = useSettings();
  return (
  <>
    <fieldset className="mb-5 border border-ink p-3.5">
      <legend className="px-1 text-[17px] font-extrabold">Are you new to brewing coffee?</legend>
      <div className="grid grid-cols-2 gap-2 mt-1" role="radiogroup" aria-label="Are you new to brewing coffee?">
        {([['easy', 'Yes, keep it simple', 'Easy mode: plain words, one step at a time'], ['pro', 'No, show me everything', 'Pro mode: every variable to dial in']] as const).map(([id, label, note]) => (
          <button key={id} type="button" role="radio" aria-checked={settings.mode === id} onClick={() => setMode(id)}
            className={`min-h-[72px] p-3 text-left border ${settings.mode === id ? 'bg-ink text-paper border-ink' : 'border-rule'}`}>
            <b className="block text-[15px] leading-tight">{label}</b>
            <small className="block text-[12.5px] leading-snug mt-1 opacity-85">{note}</small>
          </button>
        ))}
      </div>
      <p className="text-[12.5px] text-mute mt-2">You can switch any time in Settings. Your coffee data is the same in both.</p>
    </fieldset>
    <StepHead title="Choose your top 2 favourite brewing methods.">
      Tap them in order: your first pick opens on Brew. Pick one, two or more; you can set up the rest later.
    </StepHead>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      {MODE_ORDER.map(id => {
        const m = MODES[id];
        const info = METHOD_INFO[id];
        const rank = favourites.indexOf(id) + 1;
        const on = rank > 0;
        return (
          // The tile button and its info button sit side by side so no button is nested in another.
          <div
            key={id}
            className={`flex min-h-[76px] ${m.bg} ${m.on} ${on ? 'outline outline-[3px] outline-ink outline-offset-[-3px]' : ''}`}
          >
            <button
              type="button"
              onClick={() => onToggle(id)}
              aria-pressed={on}
              aria-label={on ? `${info.name}, favourite ${rank}` : info.name}
              className="flex flex-1 min-w-0 items-center gap-3.5 pl-4 pr-2 text-left"
            >
              <span
                aria-hidden
                className={`w-10 h-10 shrink-0 flex items-center justify-center text-[20px] font-black num ${
                  on ? 'bg-paper text-ink' : 'border-2 border-current opacity-70'
                }`}
              >
                {on ? rank : ''}
              </span>
              <span className="min-w-0 text-[17px] font-extrabold leading-tight">{info.name}</span>
            </button>
            <span className="shrink-0 flex items-center pr-4">
              <InfoTip title={info.name} className="!text-current hover:!text-current opacity-90" size={18}>
                {info.about}
              </InfoTip>
            </span>
          </div>
        );
      })}
    </div>

    <p className="text-[13px] text-mute mt-3" aria-live="polite">
      {favourites.length === 0
        ? 'Nothing picked yet.'
        : `Your order: ${favourites.map(c => METHOD_INFO[c].name).join(', ')}. Tap a numbered tile to take it out.`}
    </p>

    {onSkipSetup && (
      <div className="mt-6 pt-3 border-t border-rule">
        <button
          type="button"
          onClick={onSkipSetup}
          className="min-h-[48px] text-[15px] font-bold underline underline-offset-4"
        >
          Skip setup, explore first
        </button>
        <p className="text-[12.5px] text-mute">You can run this setup again from Settings.</p>
      </div>
    )}
  </>
  );
};
