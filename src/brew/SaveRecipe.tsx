import React, { useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Btn, Caps, Sheet } from './ui';
import { useCoffee } from '../context/CoffeeContext';
import { isNameTaken, nextFreeName } from './names';
import { Recipe } from '../types/coffee';

/**
 * Name a recipe before saving it. Names must be unique: when a name is taken the
 * sheet says so, offers the next running number ("… 2", "… 3") and blocks saving
 * until the name is free. `canUpdate` adds the choice to update the current recipe.
 */
export const SaveRecipeSheet: React.FC<{
  title: string;
  current: Recipe;
  canUpdate?: boolean;
  defaultMode?: 'update' | 'new';
  side: boolean;
  onSave: (name: string, mode: 'update' | 'new') => void;
  onClose: () => void;
}> = ({ title, current, canUpdate = true, defaultMode = 'update', side, onSave, onClose }) => {
  const { recipes } = useCoffee();
  const [mode, setMode] = useState<'update' | 'new'>(canUpdate ? defaultMode : 'new');
  const [name, setName] = useState(() => (mode === 'new' ? nextFreeName(current.title, recipes) : current.title));
  const exceptId = mode === 'update' ? current.id : undefined;
  const taken = name.trim() !== '' && isNameTaken(name, recipes, exceptId);
  const suggestion = useMemo(() => (taken ? nextFreeName(name, recipes, exceptId) : ''), [taken, name, recipes, exceptId]);
  const empty = name.trim() === '';

  const pick = (m: 'update' | 'new') => {
    setMode(m);
    // Suggest a fresh name when saving a copy under the same name
    if (m === 'new' && name.trim() === current.title) setName(nextFreeName(current.title, recipes));
    if (m === 'update' && isNameTaken(name, recipes, current.id) === false && name.trim() === '') setName(current.title);
  };

  return (
    <Sheet
      side={side}
      title={title}
      sub="Recipe names are unique, so each one is easy to find later."
      onClose={onClose}
      footer={<><Btn className="flex-1" onClick={onClose}>Cancel</Btn><Btn variant="primary" className="flex-[1.6]" disabled={taken || empty} onClick={() => onSave(name.trim().replace(/\s+/g, ' '), mode)}>Save</Btn></>}
    >
      {canUpdate && (
        <div role="radiogroup" aria-label="Save as" className="flex flex-col gap-2 mb-4">
          {([
            ['update', 'Update this recipe', 'Replace its saved values'],
            ['new', 'Save as a new recipe', 'Keep this one as it is'],
          ] as const).map(([v, a, b]) => (
            <button key={v} type="button" role="radio" aria-checked={mode === v} onClick={() => pick(v)}
              className={`text-left px-3 py-2.5 grid grid-cols-[18px_1fr] gap-2.5 text-[13px] leading-snug min-h-[52px] ${mode === v ? 'border-2 border-ink' : 'border border-rule m-px'}`}>
              <i className={`w-4 h-4 mt-0.5 border-[1.5px] border-ink rounded-full ${mode === v ? 'bg-[radial-gradient(circle,rgb(var(--ink))_0_4px,transparent_5px)]' : ''}`} />
              <span><b className="block text-[14px]">{a}</b>{b}</span>
            </button>
          ))}
        </div>
      )}
      <label className="block">
        <Caps className="mb-1.5">Recipe name</Caps>
        <input value={name} onChange={(e) => setName(e.target.value)} className={`w-full h-12 border bg-paper px-3 text-[16px] font-semibold ${taken ? 'border-bad' : 'border-ink'}`} aria-invalid={taken} />
      </label>
      {taken && (
        <div role="alert" className="mt-3 border-2 border-bad p-3 text-[14px] leading-snug">
          <div className="flex items-start gap-2"><AlertTriangle className="w-4 h-4 text-bad shrink-0 mt-0.5" aria-hidden /><span>A recipe called <b>"{name.trim()}"</b> already exists. Pick another name, or add a number.</span></div>
          <Btn size="md" className="mt-2.5" onClick={() => setName(suggestion)}>Use "{suggestion}"</Btn>
        </div>
      )}
      {empty && <p className="text-bad text-[13.5px] font-semibold mt-2">Give the recipe a name.</p>}
    </Sheet>
  );
};
