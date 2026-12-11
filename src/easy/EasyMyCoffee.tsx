import React, { useState } from 'react';
import { Camera, Plus } from 'lucide-react';
import { useCoffee } from '../context/CoffeeContext';
import { Bean, Recipe } from '../types/coffee';
import { MODES, MODE_ORDER } from '../brew/modes';
import { photoSrc } from '../platform/photos';
import { BeanCellar } from '../components/BeanCellar';
import { Btn } from '../brew/ui';
import { FreshDot } from './EasyBrew';
import { METHOD_INFO } from './plain';

const VERDICT_WORDS: Record<string, string> = {
  under_extracted: 'Sour', balanced: 'Just right', over_extracted: 'Bitter', channeling: 'Uneven', stalled: 'Too slow',
};

/** Easy mode's My coffee: your beans, your cups (saved recipes) and recent brews. */
export const EasyMyCoffee: React.FC<{ onBrew: (r: Recipe) => void }> = ({ onBrew }) => {
  const { beans, recipes, sessions, userPreferences } = useCoffee();
  const [form, setForm] = useState<null | { bean: Bean | null }>(null);
  const favs = userPreferences.favouriteCategories ?? [];
  const cats = [...favs, ...MODE_ORDER.filter((c) => !favs.includes(c))].filter((c) => recipes.some((r) => r.category === c));
  const h2 = 'label-caps px-5 pt-5 pb-2';

  return (
    <div className="pb-6">
      <h1 className="px-5 pt-5 text-[28px] font-extrabold">My coffee</h1>

      <div className={h2}>Your beans</div>
      <div className="px-5">
        <Btn variant="primary" className="w-full" onClick={() => setForm({ bean: null })}><Camera className="w-5 h-5" aria-hidden />Add a bean · photo of the bag</Btn>
      </div>
      <ul className="mt-2">
        {beans.map((b) => (
          <li key={b.id}>
            <button type="button" onClick={() => setForm({ bean: b })} className="w-full flex items-center gap-3 px-5 py-3 border-b border-rule text-left min-h-[72px]">
              {b.photoPath ? <img src={photoSrc(b.photoPath)} alt="" className="w-14 h-14 object-cover shrink-0" /> : <i className="w-14 h-14 bg-tint shrink-0" aria-hidden />}
              <span className="min-w-0 flex-1">
                <b className="block text-[16.5px] leading-tight truncate">{b.name}</b>
                <span className="block text-[13px] text-mute truncate">{(b.userNotes?.length ? b.userNotes : b.tastingNotes).slice(0, 3).join(' · ') || b.roaster}</span>
                <span className="block mt-0.5"><FreshDot bean={b} /></span>
              </span>
            </button>
          </li>
        ))}
        {!beans.length && <li className="px-5 py-3 text-[14px] text-mute">No beans yet. Take a photo of the bag and the app reads the label for you.</li>}
      </ul>

      <div className={h2}>Your cups · tap to brew</div>
      {cats.map((c) => (
        <div key={c}>
          <div className="px-5 pt-2 pb-1 flex items-center gap-2 text-[13px] font-bold"><i className={`w-3 h-3 ${MODES[c].bg}`} aria-hidden />{METHOD_INFO[c].name}</div>
          {recipes.filter((r) => r.category === c).map((r) => (
            <button key={r.id} type="button" onClick={() => onBrew(r)} className="w-full flex items-center justify-between gap-3 px-5 min-h-[56px] py-2 border-b border-rule text-left">
              <span className="min-w-0">
                <b className="block text-[16px] truncate">{r.title}</b>
                <span className="text-[13px] text-mute">{beans.find((b) => b.id === r.beanId)?.name ?? 'Any bean'}</span>
              </span>
              <span className="shrink-0 text-[13px] font-bold border border-ink px-3 py-2">Brew</span>
            </button>
          ))}
        </div>
      ))}

      {sessions.length > 0 && (
        <>
          <div className={h2}>Recent brews</div>
          <ul>
            {sessions.slice(0, 6).map((s) => (
              <li key={s.id} className="flex items-center gap-3 px-5 py-2.5 border-b border-rule">
                {s.photoPath ? <img src={photoSrc(s.photoPath)} alt="" className="w-12 h-12 object-cover shrink-0" /> : <i className={`w-12 h-12 shrink-0 ${MODES[s.category]?.bg ?? 'bg-tint'} opacity-80`} aria-hidden />}
                <span className="min-w-0 flex-1">
                  <b className="block text-[15px] truncate">{s.recipeTitle}</b>
                  <span className="block text-[13px] text-mute truncate">{s.beanName} · {new Date(s.timestamp).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span>
                </span>
                <span className="shrink-0 text-[13px] font-bold">{VERDICT_WORDS[s.sensory.verdict] ?? ''}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {form && <BeanCellar formOnly={{ bean: form.bean, onClose: () => setForm(null) }} />}
    </div>
  );
};
