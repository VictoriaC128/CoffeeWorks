import React from 'react';
import { Sheet, Btn } from '../brew/ui';
import { GRIND_WORDS, GrindBand, bandIndex } from './plain';
import fine from '../assets/grind/grind-fine.jpg';
import mediumFine from '../assets/grind/grind-medium-fine.jpg';
import medium from '../assets/grind/grind-medium.jpg';
import mediumCoarse from '../assets/grind/grind-medium-coarse.jpg';

/** The four sizes we have real photos of (Alorin, CC BY 4.0, cropped). */
const PHOTOS: { band: GrindBand; src: string }[] = [
  { band: 'fine', src: fine },
  { band: 'medium-fine', src: mediumFine },
  { band: 'medium', src: medium },
  { band: 'medium-coarse', src: mediumCoarse },
];

export const PHOTO_CREDIT = 'Photos: Alorin, CC BY 4.0, via Wikimedia Commons (cropped)';
export const LICENCE_URL = 'https://creativecommons.org/licenses/by/4.0/';

/** Easy mode: what a grind size looks like, with your recipe's size marked. */
export const GrindRuler: React.FC<{ band: GrindBand; setting?: string; onClose: () => void }> = ({ band, setting, onClose }) => {
  const i = bandIndex(band);
  const first = bandIndex(PHOTOS[0].band), last = bandIndex(PHOTOS[PHOTOS.length - 1].band);
  // Outside the photos: mark the nearest one and say which way yours goes
  const marked: GrindBand = i < first ? PHOTOS[0].band : i > last ? PHOTOS[PHOTOS.length - 1].band : band;
  const offNote = i < first ? 'Your grind is finer than this' : i > last ? 'Your grind is coarser than this' : '';
  const w = GRIND_WORDS[band];
  return (
    <Sheet side={false} title="Grind sizes" sub={`Your recipe: ${w.name.toLowerCase()}, ${w.like}`} onClose={onClose}
      footer={<Btn variant="primary" className="flex-1" onClick={onClose}>Got it</Btn>}>
      <p className="text-[14px] leading-snug mb-3">Finer coffee = slower water, stronger taste. Coarser = faster, lighter. The whole bean in each photo shows the size.</p>
      <ol className="flex flex-col gap-2.5">
        {PHOTOS.map((p) => {
          const pw = GRIND_WORDS[p.band];
          const on = p.band === marked;
          return (
            <li key={p.band} className={`flex gap-3 items-center p-2 border ${on ? 'border-[3px] border-ink' : 'border-rule'}`}>
              <img src={p.src} alt={`${pw.name} ground coffee next to a whole bean`} className="w-[96px] h-[96px] object-cover shrink-0" />
              <div className="min-w-0">
                <b className="block text-[17px] leading-tight">{pw.name}</b>
                <span className="block text-[14px] leading-snug">{pw.like[0].toUpperCase() + pw.like.slice(1)}</span>
                <span className="block text-[12.5px] text-mute leading-snug">{pw.for}</span>
                {on && (
                  <span className="inline-block mt-1.5 bg-ink text-paper px-2 py-0.5 text-[12px] font-bold">
                    {offNote || 'Your recipe'}{setting ? ` · ${setting}` : ''}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <div className="mt-3 bg-tint p-3 text-[13.5px] leading-snug">
        <b>Check by feel.</b> Rub a pinch between your fingers. {w.name} feels {w.like.replace('like ', 'like ')}.
      </div>
      <p className="mt-3 text-[11.5px] text-mute">
        {PHOTO_CREDIT}. <a href={LICENCE_URL} target="_blank" rel="noreferrer" className="underline">Licence</a>
      </p>
    </Sheet>
  );
};
