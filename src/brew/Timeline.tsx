import React from 'react';
import { BrewStep } from '../types/coffee';
import { clock } from '../settings/format';

/**
 * Step-proportional timeline. Done steps are ink, the current step fills with
 * the mode colour, the playhead is flow orange. Ticks mark every 1 s (short
 * brews) or 5 s.
 */
export const Timeline: React.FC<{
  steps: BrewStep[];
  segments: { start: number; duration: number }[];
  stepIndex: number;
  inStepSec: number;
  elapsedSec: number;
  started: boolean;
  modeBg: string;
  showNames?: boolean;
  height?: number;
  caption?: React.ReactNode;
}> = ({ steps, segments, stepIndex, inStepSec, elapsedSec, started, modeBg, showNames, height = 26, caption }) => {
  const total = Math.max(1, segments.reduce((a, s) => a + s.duration, 0));
  const tick = total <= 60 ? 1 : 5;
  const tickPct = (tick / total) * 100;
  // Playhead sits on the plan: start of current step + time spent in it
  const cur = segments[stepIndex];
  const head = started && cur ? Math.min(100, ((cur.start + Math.min(inStepSec, cur.duration)) / total) * 100) : 0;

  // Time labels at step boundaries, dropping any closer than 6% to the previous
  const marks: { pct: number; t: number }[] = [];
  [...segments.map((s) => s.start), total].forEach((t) => {
    const pct = (t / total) * 100;
    const last = marks[marks.length - 1];
    if (!last || pct - last.pct >= 6 || t === total) {
      if (last && t === total && pct - last.pct < 6 && marks.length > 1) marks.pop();
      marks.push({ pct, t });
    }
  });

  return (
    <div aria-label={`Brew timeline, ${clock(elapsedSec)} of ${clock(total)}`} role="img">
      {caption && <div className="flex justify-between text-[11px] text-mute font-semibold mb-1">{caption}<span>each tick = {tick} s</span></div>}
      {showNames && (
        <div className="flex text-[11px] font-bold text-mute mb-1">
          {segments.map((s, i) => (
            <span key={i} style={{ width: `${(s.duration / total) * 100}%` }} className={`truncate pl-1 ${i === stepIndex && started ? 'text-ink' : ''}`}>
              {i === stepIndex && started ? `${i + 1} now` : steps[i]?.name.split(' ')[0]}
            </span>
          ))}
        </div>
      )}
      <div className="relative flex border border-ink" style={{ height, backgroundImage: `repeating-linear-gradient(90deg, transparent 0 calc(${tickPct}% - 1px), rgb(var(--rule)) calc(${tickPct}% - 1px) ${tickPct}%)` }}>
        {segments.map((s, i) => {
          const done = started && i < stepIndex;
          const now = started && i === stepIndex;
          return (
            <div
              key={i}
              className={`relative h-full ${i < segments.length - 1 ? 'border-r-2' : ''} ${done ? 'bg-ink border-paper' : 'border-ink'}`}
              style={{ width: `${(s.duration / total) * 100}%` }}
            >
              {now && <i className={`absolute inset-y-0 left-0 ${modeBg}`} style={{ width: `${Math.min(100, (inStepSec / s.duration) * 100)}%` }} />}
            </div>
          );
        })}
        {started && <div className="absolute -top-1.5 -bottom-1.5 w-[3px] bg-flow" style={{ left: `calc(${head}% - 1px)` }} />}
      </div>
      <div className="relative h-4 mt-1 text-[11px] text-mute">
        {marks.map((m, i) => (
          <span
            key={i}
            className="absolute whitespace-nowrap"
            style={{ left: `${m.pct}%`, transform: i === 0 ? 'none' : i === marks.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)' }}
          >
            {clock(m.t)}
          </span>
        ))}
      </div>
    </div>
  );
};

/**
 * Bold timeline: tall, labelled segments sized by time. Done steps are ink with
 * the actual time, the current step is solid mode colour with a darker fill as it
 * runs, upcoming steps are a tint of the mode colour. The live position is shown by
 * flow-orange markers above and below the bar so labels stay readable.
 */
export const BoldTimeline: React.FC<{
  steps: BrewStep[];
  segments: { start: number; duration: number }[];
  stepIndex: number;
  inStepSec: number;
  elapsedSec: number;
  started: boolean;
  actual: number[];
  cssVar: string;
  onClass: string;
  size: 'tablet' | 'phone';
  fmtTime: (s: number) => string;
  fmtWeight: (g: number) => string;
  lead?: React.ReactNode;
}> = ({ steps, segments, stepIndex, inStepSec, elapsedSec, started, actual, cssVar, onClass, size, fmtTime, fmtWeight, lead }) => {
  const total = Math.max(1, segments.reduce((a, s) => a + s.duration, 0));
  const tablet = size === 'tablet';
  const cur = segments[stepIndex];
  const head = started && cur ? Math.min(100, ((cur.start + Math.min(inStepSec, cur.duration)) / total) * 100) : 0;
  const marks: { pct: number; t: number }[] = [];
  [...segments.map((s) => s.start), total].forEach((t) => {
    const pct = (t / total) * 100;
    const last = marks[marks.length - 1];
    if (!last || pct - last.pct >= (tablet ? 6 : 12) || t === total) {
      if (last && t === total && pct - last.pct < (tablet ? 6 : 12) && marks.length > 1) marks.pop();
      marks.push({ pct, t });
    }
  });
  const mc = (a = 1) => `rgb(var(${cssVar}) / ${a})`;

  return (
    <div className={`flex gap-1 items-stretch ${tablet ? '' : ''}`}>
      {lead}
      <div className="flex-1 min-w-0" role="img" aria-label={`Brew timeline, ${fmtTime(elapsedSec)} of ${fmtTime(total)}`}>
        <div className={`relative flex ${tablet ? 'gap-1 h-[104px] mt-3.5' : 'gap-[3px] h-14 mt-3'}`}>
          {segments.map((s, i) => {
            const st = steps[i];
            const done = started && i < stepIndex;
            const now = started && i === stepIndex;
            const pct = (s.duration / total) * 100;
            const showName = tablet || pct >= 17;
            const time = done && actual[i] !== undefined ? actual[i] : now ? Math.max(0, s.duration - inStepSec) : s.duration;
            return (
              <div key={i}
                className={`relative min-w-0 overflow-hidden flex flex-col justify-center border-2 ${tablet ? 'px-3' : 'px-1.5'} ${done ? 'bg-ink border-ink text-paper' : now ? `${onClass}` : ''}`}
                style={{
                  width: `${pct}%`,
                  background: done ? undefined : now ? mc() : mc(0.14),
                  borderColor: done ? undefined : mc(),
                  color: done || now ? undefined : `rgb(var(--ink))`,
                }}>
                {now && <i className="absolute inset-y-0 left-0 bg-[rgb(0_0_0/0.28)]" style={{ width: `${Math.min(100, (inStepSec / s.duration) * 100)}%` }} aria-hidden />}
                <span className="relative min-w-0">
                  {showName && <span className={`block font-extrabold truncate leading-tight ${tablet ? 'text-[18px]' : 'text-[12px]'}`}>{st?.name.split(/[,(]/)[0]}{done ? ' ✓' : now && tablet ? ' · now' : ''}</span>}
                  <span className={`block num font-extrabold leading-none ${tablet ? 'text-[30px] mt-0.5' : 'text-[17px]'}`}>{fmtTime(time)}{now && tablet && <span className="text-[14px] font-semibold ml-1.5 tracking-normal" style={{ fontStretch: '100%' }}>left</span>}</span>
                  {tablet && (done
                    ? <span className="block text-[12.5px] font-semibold opacity-80 mt-0.5">plan {fmtTime(s.duration)}</span>
                    : st?.targetWeightGrams ? <span className="block text-[12.5px] font-semibold opacity-80 mt-0.5 truncate">to {fmtWeight(st.targetWeightGrams)}</span> : null)}
                </span>
              </div>
            );
          })}
          {started && (
            <>
              <div className={`absolute bg-flow ${tablet ? '-top-3.5 h-3 w-[6px]' : '-top-3 h-2.5 w-[5px]'}`} style={{ left: `calc(${head}% - 3px)` }} aria-hidden />
              <div className={`absolute bg-flow ${tablet ? '-bottom-3.5 h-3 w-[6px]' : '-bottom-3 h-2.5 w-[5px]'}`} style={{ left: `calc(${head}% - 3px)` }} aria-hidden />
            </>
          )}
        </div>
        <div className={`relative ${tablet ? 'h-5 mt-4 text-[14px]' : 'h-4 mt-3.5 text-[11px]'} font-semibold text-mute`}>
          {marks.map((m, i) => (
            <span key={i} className="absolute whitespace-nowrap" style={{ left: `${m.pct}%`, transform: i === 0 ? 'none' : i === marks.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)' }}>{fmtTime(m.t)}</span>
          ))}
        </div>
      </div>
    </div>
  );
};
