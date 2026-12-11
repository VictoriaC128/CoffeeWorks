import React from 'react';
import { Check, Mic, MicOff, Pause, Play, Plus, RotateCcw, SkipForward } from 'lucide-react';
import { BrewModel, beanAgeDays, finishLabel, runningAdvice } from './model';
import { LabelBand, LockChip } from './LabelBand';
import { BoldTimeline, Timeline } from './Timeline';
import { Btn } from './ui';
import { useSettings } from '../settings/SettingsContext';
import * as F from '../settings/format';
import { grindShort } from './steps';
import { LayoutMode } from '../shell/LayoutContext';
import { InfoTip } from './InfoTip';

/* ---------- shared derived values ---------- */
function useView(m: BrewModel) {
  const { settings } = useSettings();
  const u = settings.units;
  const t = m.timer;
  const step = m.steps[t.stepIndex];
  const prevTarget = (() => {
    for (let i = t.stepIndex - 1; i >= 0; i--) if (m.steps[i].targetWeightGrams) return m.steps[i].targetWeightGrams!;
    return 0;
  })();
  const inStep = t.plannedSec - t.leftSec;
  const aimFlow = step?.targetWeightGrams ? (step.targetWeightGrams - prevTarget) / Math.max(1, step.durationSeconds) : undefined;
  const w = (g: number) => F.text(F.scale(g, u, m.mode.scaleIsWater));
  const target = step?.targetWeightGrams
    ? `${m.mode.scaleIsWater ? 'Pour to' : 'Yield to'} ${w(step.targetWeightGrams)}`
    : step?.control === 'pressure' && step.target !== undefined
      ? `Hold ${step.target} bar`
      : step?.notes?.split('.')[0] || '';
  const count = !t.started ? F.clock(step?.durationSeconds ?? 0, u) : t.overtime ? `+${F.clock(-t.leftSec, u)}` : F.countdown(t.leftSec, u);
  const nextStep = m.steps[t.stepIndex + 1];
  return { u, t, step, inStep, aimFlow, target, count, nextStep, w };
}

const StepCaption: React.FC<{ m: BrewModel; started: boolean; idx: number }> = ({ m, started, idx }) => (
  <div className="label-caps">
    Step {idx + 1} of {m.steps.length} · {started ? 'time left in this step' : 'ready'}
  </div>
);

/* ---------- step boxes (full layout) ---------- */
const StepBoxes: React.FC<{ m: BrewModel; dense?: boolean }> = ({ m, dense }) => {
  const { t, u, w } = { ...useView(m) };
  return (
    <section className="grid border-b border-rule" style={{ gridTemplateColumns: `${dense ? 92 : 150}px repeat(${m.steps.length}, minmax(0,1fr))` }}>
      <button type="button" onClick={() => m.open('prep')} className={`text-left border-r border-rule bg-tint ${dense ? 'px-2.5 py-1.5' : 'px-4 py-3'}`} style={{ boxShadow: `inset 0 -5px 0 rgb(var(${m.mode.cssVar}))` }}>
        <div className="label-caps !text-[10px] truncate">00 {m.setup.prepDone.length ? '✓ ' : ''}prep</div>
        {dense ? (
          <div className="text-[15px] font-extrabold underline underline-offset-2 mt-1">Prep</div>
        ) : (
          <>
            <div className="text-[14px] font-semibold underline underline-offset-2 mt-0.5">{m.recipe.category === 'espresso' || m.recipe.category === 'manual_lever' ? 'Beans prep' : 'Brew prep'}</div>
            <div className="text-[24px] font-extrabold num mt-1.5 leading-none">{F.text(F.coffee(m.setup.dose, u))}</div>
            <div className="text-[12px] text-mute mt-1 truncate">{grindShort(m.setup.grind)} · {F.text(F.temp(m.setup.tempC, u))}</div>
          </>
        )}
      </button>
      {m.steps.map((s, i) => {
        const done = t.started && i < t.stepIndex;
        const now = t.started && i === t.stepIndex;
        const actual = t.actual[i];
        return (
          <div key={s.id} className={`min-w-0 border-r border-rule last:border-r-0 ${dense ? 'px-2.5 py-1.5' : 'px-4 py-3'} ${now ? `${m.mode.bg} ${m.mode.on}` : ''}`}>
            <div className={`text-[10.5px] tracking-[0.08em] uppercase font-bold truncate ${now ? 'opacity-85' : 'text-mute'}`}>
              {String(i + 1).padStart(2, '0')}{done ? ' ✓' : now ? ' · now' : ''}{dense ? ` ${s.name}` : ''}
            </div>
            {!dense && <div className={`text-[14px] font-semibold mt-0.5 truncate ${done ? 'line-through text-mute' : ''}`}>{s.name}</div>}
            <div className={`num font-extrabold leading-none ${dense ? 'text-[20px] mt-0.5' : 'text-[36px] mt-1.5'} ${done ? 'text-mute' : ''}`}>
              {F.clock(done && actual !== undefined ? actual : s.durationSeconds + (t.ext[i] || 0), u)}
            </div>
            {!dense && (
              <div className={`text-[12.5px] mt-1 truncate ${now ? 'opacity-85' : 'text-mute'}`}>
                {done ? `plan ${F.clock(s.durationSeconds, u)}` : s.targetWeightGrams ? `to ${w(s.targetWeightGrams)}` : s.control === 'pressure' && s.target !== undefined ? `${s.target} bar` : ''}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
};

const Advice: React.FC<{ m: BrewModel; className?: string; small?: boolean }> = ({ m, className = '', small }) => (
  <div className={`border border-ink flex items-start gap-3 ${small ? 'px-2.5 py-2 text-[13px]' : 'px-4 py-3 text-[15px]'} leading-snug ${className}`}>
    <b className="shrink-0 bg-ink text-paper text-[10.5px] tracking-[0.1em] uppercase px-1.5 py-1 leading-none mt-0.5">Dial-in</b>
    <span>{runningAdvice(m.history, grindShort(m.setup.grind))}</span>
  </div>
);

/* ---------- controls ---------- */
const Controls: React.FC<{ m: BrewModel; layout: LayoutMode }> = ({ m, layout }) => {
  const t = m.timer;
  const last = t.stepIndex >= m.steps.length - 1;
  if (!t.started) {
    return (
      <>
        <Btn onClick={() => m.open('prep')} size={layout === 'full' ? 'lg' : 'md'}>{m.setup.prepDone.length ? 'Prep ✓' : 'Prep'}</Btn>
        <Btn onClick={() => m.open('steps')} size={layout === 'full' ? 'lg' : 'md'} className={layout === 'simple' ? 'col-span-2' : ''}>Edit steps</Btn>
        <Btn variant="primary" onClick={t.start} size={layout === 'compact' ? 'md' : 'lg'} className={layout === 'simple' ? 'col-span-full' : 'ml-auto px-9'}>
          <Play className="w-5 h-5 fill-current" /> Start brew
        </Btn>
      </>
    );
  }
  const sz = 'md';
  const tight = layout === 'simple' ? '!px-1.5 !gap-1' : '';
  return (
    <>
      <Btn onClick={t.toggle} size={sz} className={tight} aria-label={t.running ? 'Pause' : 'Resume'}>
        {t.running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}{t.running ? 'Pause' : 'Resume'}
      </Btn>
      <Btn onClick={() => t.addTime(5)} size={sz} className={tight} aria-label="Add 5 seconds to this step"><Plus className="w-4 h-4" />5 s</Btn>
      <Btn onClick={t.next} size={sz} className={tight} disabled={last} aria-label="Next step"><SkipForward className="w-4 h-4" />{layout === 'simple' ? 'Next' : 'Next step'}</Btn>
      <Btn onClick={m.askRestart} size={sz} className={tight} aria-label="Restart brew"><RotateCcw className="w-4 h-4" />{layout === 'simple' ? '' : 'Restart'}</Btn>
      <Btn variant="primary" onClick={m.finish} size={layout === 'compact' ? 'md' : 'lg'} className={layout === 'simple' ? 'col-span-full' : 'ml-auto px-6'}>
        <Check className="w-5 h-5" />{finishLabel(m.recipe.category)}
      </Btn>
    </>
  );
};

/* ---------- voice ---------- */
const VoiceBtn: React.FC<{ m: BrewModel; compact?: boolean }> = ({ m, compact }) => (
  <button type="button" onClick={m.voice.toggle} aria-pressed={m.voice.on} disabled={m.voice.busy}
    aria-label={m.voice.on ? 'Voice control on. Tap to turn off' : 'Turn on voice control'}
    className={`inline-flex items-center gap-1.5 border font-extrabold uppercase tracking-[0.06em] shrink-0 ${compact ? 'min-h-[40px] px-2.5 text-[11px]' : 'min-h-[48px] px-3.5 text-[12px]'} ${m.voice.on ? 'bg-ink text-paper border-ink' : 'border-ink'}`}>
    {m.voice.on ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
    {m.voice.busy ? '…' : m.voice.on ? 'Listening' : 'Voice'}
  </button>
);

/* ---------- before you start ---------- */
const BeforeStart: React.FC<{ m: BrewModel; layout: LayoutMode }> = ({ m, layout }) => {
  const { u } = useView(m);
  const age = beanAgeDays(m.bean);
  const g = m.gear;
  const gearSub = g ? [g.dripperModel || g.machineModel?.split('/')[0].trim(), g.grinderModel?.split('(')[0].trim(), g.filterPaperType?.split('/')[0].trim()].filter(Boolean).join(' · ') : 'Add a rig in Gear';
  const fresh = age === undefined ? '' : age < (m.bean?.degassingDaysIdeal ?? 7) ? 'resting' : age <= 45 ? 'peak window' : 'past peak';
  const rows: { k: string; v: React.ReactNode; s: React.ReactNode; open: () => void; label: string }[] = [
    { k: layout === 'full' ? 'Brewing method' : 'Method', v: <><i className={`inline-block w-3 h-3 mr-1.5 align-[1px] ${m.mode.bg}`} />{m.methodName}</>, s: `${m.steps.length} steps · ${F.clock(m.timer.totalPlanned, u)}`, open: () => m.open('change', 'method'), label: 'brewing method' },
    { k: layout === 'full' ? 'Main gear' : 'Gear', v: g?.name ?? 'No rig yet', s: gearSub, open: () => m.open('change', 'gear'), label: 'gear' },
    { k: 'Beans', v: m.bean?.name ?? 'No bean set', s: age !== undefined ? <><i className={`inline-block w-2.5 h-2.5 mr-1 ${fresh === 'peak window' ? 'bg-ok' : fresh === 'past peak' ? 'bg-bad' : 'border border-ink'}`} />{age} d off roast · {fresh}</> : 'Add a roast date in Beans', open: () => m.open('change', 'bean'), label: 'beans' },
  ];
  const changeBtn = (r: typeof rows[number]) => (
    <button type="button" onClick={r.open} aria-label={`Change ${r.label}`} className="shrink-0 min-h-[40px] px-2.5 border border-ink text-[11px] font-extrabold uppercase tracking-[0.06em]">Change</button>
  );
  if (layout === 'full' || layout === 'compact') {
    return (
      <section className="grid grid-cols-3 border-b border-ink shrink-0" aria-label="Before you start">
        {rows.map((r) => (
          <div key={r.k} className={`${layout === 'compact' ? 'px-3 py-1.5' : 'px-5 py-2.5'} border-r border-rule last:border-r-0 flex items-center gap-3 min-w-0`}>
            <div className="min-w-0 flex-1">
              <div className="label-caps !text-[10px]">{r.k}</div>
              <div className={`font-extrabold truncate ${layout === 'compact' ? 'text-[14px]' : 'text-[18px]'}`}>{r.v}</div>
              {layout === 'full' && <div className="text-[12.5px] text-mute truncate">{r.s}</div>}
            </div>
            {changeBtn(r)}
          </div>
        ))}
      </section>
    );
  }
  return (
    <section className="border-b border-ink shrink-0" aria-label="Before you start">
      <div className="flex justify-between items-baseline px-4 pt-1.5"><b className="text-[11.5px] tracking-[0.1em] uppercase">Before you start</b><span className="text-[11.5px] text-mute">Tap Change to swap</span></div>
      {rows.map((r) => (
        <div key={r.k} className="grid grid-cols-[56px_1fr_auto] gap-2.5 items-center px-4 py-1 border-t border-rule min-h-[48px]">
          <span className="label-caps !text-[10px]">{r.k}</span>
          <div className="min-w-0"><div className="text-[14.5px] font-bold truncate leading-tight">{r.v}</div><div className="text-[11.5px] text-mute truncate">{r.s}</div></div>
          {changeBtn(r)}
        </div>
      ))}
    </section>
  );
};

/* ---------- side panels ---------- */
const SidePanels: React.FC<{ m: BrewModel; compact?: boolean }> = ({ m, compact }) => {
  const { t, u, aimFlow, nextStep, w } = useView(m);
  const step = m.steps[t.stepIndex];
  const v = compact ? 'text-[24px]' : 'text-[44px]';
  const third = m.mode.pressure
    ? { k: 'Pressure', v: step?.control === 'pressure' && step.target !== undefined ? step.target.toFixed(1) : '—', u: step?.control === 'pressure' ? 'bar · target' : '' }
    : nextStep
      ? { k: 'Next', v: nextStep.name, u: nextStep.targetWeightGrams ? `${F.clock(nextStep.durationSeconds, u)} → ${w(nextStep.targetWeightGrams)}` : F.clock(nextStep.durationSeconds, u), small: true }
      : { k: 'Next', v: 'Finish', u: 'taste & log', small: true };
  return (
    <div className="border-l border-rule grid grid-rows-3 min-h-0">
      <div className={`${compact ? 'px-3.5 py-1' : 'px-5 py-3'} border-b border-rule flex flex-col justify-center`}>
        <span className="label-caps">Total time</span>
        <span className={`${v} font-bold num leading-tight`}>{F.clock(t.elapsedSec, u)}<span className="text-[14px] text-mute font-medium ml-1 tracking-normal" style={{ fontStretch: '100%' }}>/ {F.clock(t.totalPlanned, u)}</span></span>
      </div>
      <div className={`${compact ? 'px-3.5 py-1' : 'px-5 py-3'} border-b border-rule flex flex-col justify-center text-flow`}>
        <span className="label-caps !text-flow">Flow · aim</span>
        <span className={`${v} font-bold num leading-tight`}>
          {aimFlow !== undefined ? F.flow(aimFlow, u).value : '—'}
          <span className="text-[14px] font-medium ml-1 tracking-normal" style={{ fontStretch: '100%' }}>{aimFlow !== undefined ? F.flow(aimFlow, u).unit : 'no pour this step'}</span>
        </span>
      </div>
      <div className={`${compact ? 'px-3.5 py-1' : 'px-5 py-3'} flex flex-col justify-center min-w-0`}>
        <span className="label-caps">{third.k}</span>
        <span className={`${'small' in third && third.small ? (compact ? 'text-[18px]' : 'text-[26px]') : v} font-bold leading-tight truncate`}>
          {third.v}<span className="text-[13px] text-mute font-medium ml-1.5 tracking-normal" style={{ fontStretch: '100%' }}>{third.u}</span>
        </span>
      </div>
    </div>
  );
};

/* ---------- layouts ---------- */
export const RunningView: React.FC<{ m: BrewModel; layout: LayoutMode }> = ({ m, layout }) => {
  const { t, u, step, inStep, target, count, w } = useView(m);
  void step;
  const caption = (
    <span>Timeline · planned · <button type="button" className="underline font-bold text-ink" onClick={() => m.open('steps')}>Edit steps</button></span>
  );
  const timeline = (h?: number, names?: boolean) => (
    <Timeline steps={m.steps} segments={t.timeline} stepIndex={t.stepIndex} inStepSec={inStep} elapsedSec={t.elapsedSec} started={t.started} modeBg={m.mode.bg} height={h} showNames={names} caption={layout === 'full' ? caption : undefined} />
  );

  if (layout === 'full') {
    return (
      <div className="min-h-full flex flex-col">
        <LabelBand m={m} variant="full" />
        {!t.started && <BeforeStart m={m} layout="full" />}
        <section className="grid grid-cols-[1fr_300px] border-b border-ink flex-1 min-h-[260px]">
          <div className="px-7 pt-4 pb-4 flex flex-col">
            <StepCaption m={m} started={t.started} idx={t.stepIndex} />
            <div className="text-[22px] font-bold mt-1.5">{step?.name}</div>
            <div className="num font-extrabold leading-[0.82] my-auto py-2 whitespace-nowrap text-[clamp(110px,min(21vh,15vw),190px)]">
              {count}<span className="text-[38px] font-semibold text-mute tracking-normal ml-3" style={{ fontStretch: '100%' }}>of {F.clock(t.plannedSec, u)}</span>
            </div>
            <div className="text-[20px] font-semibold">{target}</div>
          </div>
          <SidePanels m={m} />
        </section>
        <div className="px-7 pt-2 pb-1 border-b border-rule shrink-0">
          <div className="flex justify-between text-[12px] text-mute font-bold">
            <span>Timeline · <button type="button" className="underline text-ink" onClick={() => m.open('steps')}>Edit steps</button></span>
            <span>{t.started ? <><b className="text-flow">{F.clock(t.elapsedSec, u)}</b> of {F.clock(t.totalPlanned, u)}</> : `${F.clock(t.totalPlanned, u)} total`}</span>
          </div>
          <BoldTimeline steps={m.steps} segments={t.timeline} stepIndex={t.stepIndex} inStepSec={inStep} elapsedSec={t.elapsedSec} started={t.started} actual={t.actual}
            cssVar={m.mode.cssVar} onClass={m.mode.on} size="tablet" fmtTime={(x) => F.clock(x, u)} fmtWeight={w}
            lead={
              <button type="button" onClick={() => m.open('prep')} className="mt-3.5 h-[104px] w-[118px] shrink-0 bg-tint border-2 border-ink px-3 flex flex-col justify-center text-left" aria-label="Open brew prep">
                <span className="label-caps !text-[10.5px]">00 Prep{m.setup.prepDone.length ? ' ✓' : ''}</span>
                <span className="num text-[30px] font-extrabold leading-none mt-1">{F.text(F.coffee(m.setup.dose, u))}</span>
                <span className="text-[12.5px] underline text-mute mt-1">{m.mode.pressure ? 'Beans prep' : 'Brew prep'}</span>
              </button>
            } />
        </div>
        <footer className="border-t border-ink mt-auto flex items-center gap-3 px-7 py-3">
          <Controls m={m} layout={layout} />
          <DialInTip m={m} />
          <VoiceBtn m={m} />
          <LockChip className="order-none" />
        </footer>
      </div>
    );
  }

  if (layout === 'compact') {
    return (
      <div className="h-full flex flex-col">
        <LabelBand m={m} variant="compact" />
        {!t.started && <BeforeStart m={m} layout="compact" />}
        <section className="grid grid-cols-[1fr_236px] border-b border-ink flex-1 min-h-0">
          <div className="px-4 py-2 flex flex-col min-w-0">
            <div className="label-caps !text-[10px]">Step {t.stepIndex + 1} of {m.steps.length} <b className="text-ink normal-case tracking-normal text-[13px] ml-1.5">{step?.name}</b></div>
            <div className="num font-extrabold leading-[0.86] my-auto whitespace-nowrap text-[clamp(64px,27vh,120px)]">
              {count}<span className="text-[22px] font-semibold text-mute tracking-normal ml-2" style={{ fontStretch: '100%' }}>/ {F.clock(t.plannedSec, u)}</span>
            </div>
            <div className="text-[14px] font-semibold truncate">{target}</div>
          </div>
          <SidePanels m={m} compact />
        </section>
        <StepBoxes m={m} dense />
        <div className="px-4 pt-1">{timeline(14)}</div>
        <footer className="border-t border-ink flex items-center gap-2 px-3 py-1.5">
          <Controls m={m} layout={layout} />
          <VoiceBtn m={m} compact />
        </footer>
      </div>
    );
  }

  // simple (upright phone or tablet): one page. Header, step, totals and the
  // controls stay put; only the step list scrolls when a recipe has many steps.
  const wide = typeof window !== 'undefined' && window.innerWidth >= 700;
  return (
    <div className="h-full flex flex-col">
      <LabelBand m={m} variant="simple" />
      {!t.started && <BeforeStart m={m} layout="simple" />}
      <section className="px-4 pt-2.5 pb-2 border-b border-ink shrink-0">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <StepCaption m={m} started={t.started} idx={t.stepIndex} />
            <div className="text-[17px] font-bold mt-0.5 truncate">{step?.name}</div>
          </div>
          <div className="flex gap-1.5 shrink-0"><VoiceBtn m={m} compact /><DialInTip m={m} /></div>
        </div>
        <div className="flex items-end gap-3 mt-1">
          <div className="num font-extrabold leading-[0.84] whitespace-nowrap text-[clamp(64px,min(12vh,26vw),150px)]">{count}</div>
          <div className="min-w-0 pb-1">
            <div className="text-[18px] font-semibold text-mute num">/ {F.clock(t.plannedSec, u)}</div>
            <div className="text-[15px] font-semibold leading-snug line-clamp-2">{target}</div>
          </div>
        </div>
      </section>
      <div className={`grid ${wide ? 'grid-cols-3' : 'grid-cols-2'} border-b border-rule shrink-0`}>
        <div className="px-4 py-1.5 border-r border-rule">
          <div className="label-caps !text-[10.5px]">Total</div>
          <div className="text-[24px] font-bold num leading-tight">{F.clock(t.elapsedSec, u)}<span className="text-[13px] text-mute font-medium ml-1 tracking-normal" style={{ fontStretch: '100%' }}>/ {F.clock(t.totalPlanned, u)}</span></div>
        </div>
        <FlowCell m={m} />
        {wide && (
          <div className="px-4 py-1.5 border-l border-rule min-w-0">
            <div className="label-caps !text-[10.5px]">Next</div>
            <div className="text-[22px] font-bold leading-tight truncate">{m.steps[t.stepIndex + 1]?.name ?? 'Finish'}</div>
          </div>
        )}
      </div>
      <div className="px-4 pt-1.5 pb-1 border-b border-rule shrink-0">
        {t.started
          ? <BoldTimeline steps={m.steps} segments={t.timeline} stepIndex={t.stepIndex} inStepSec={inStep} elapsedSec={t.elapsedSec} started actual={t.actual}
              cssVar={m.mode.cssVar} onClass={m.mode.on} size="phone" fmtTime={(x) => F.clock(x, u)} fmtWeight={w} />
          : timeline(24, true)}
      </div>
      <StepList m={m} />
      <div className={`shrink-0 border-t border-ink px-4 pt-2 pb-2.5 grid gap-2 ${t.started ? 'grid-cols-4' : 'grid-cols-3'}`}>
        <Controls m={m} layout="simple" />
      </div>
    </div>
  );
};

/** Compact, self-scrolling step list for the one-page phone layout. Keeps the current step in view. */
const StepList: React.FC<{ m: BrewModel }> = ({ m }) => {
  const { t, u, w } = useView(m);
  const listRef = React.useRef<HTMLOListElement>(null);
  React.useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>('[data-now="true"]');
    el?.scrollIntoView({ block: 'nearest' });
  }, [t.stepIndex]);
  const row = 'grid grid-cols-[26px_1fr_auto_60px] items-baseline gap-x-1 px-4 py-1.5 border-b border-rule text-[14px]';
  return (
    <ol ref={listRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain" aria-label="Steps">
      <li>
        <button type="button" onClick={() => m.open('prep')} className={`w-full text-left ${row}`}>
          <span className="text-mute">00</span>
          <span className="underline underline-offset-2 font-semibold truncate">{m.mode.pressure ? 'Beans prep' : 'Brew prep'}{m.setup.prepDone.length ? ' ✓' : ''}</span>
          <span className="num text-[18px] font-extrabold">{F.text(F.coffee(m.setup.dose, u))}</span>
          <span className="text-right text-mute text-[13px] truncate">{grindShort(m.setup.grind)}</span>
        </button>
      </li>
      {m.steps.map((s, i) => {
        const done = t.started && i < t.stepIndex;
        const now = t.started && i === t.stepIndex;
        return (
          <li key={s.id} data-now={now} className={`${row} ${now ? `${m.mode.bg} ${m.mode.on} font-bold` : done ? 'text-mute' : ''}`}>
            <span>{String(i + 1).padStart(2, '0')}</span>
            <span className={`truncate ${done ? 'line-through' : ''}`}>{s.name}</span>
            <span className="num text-[18px] font-extrabold">{F.clock(done && t.actual[i] !== undefined ? t.actual[i] : s.durationSeconds + (t.ext[i] || 0), u)}</span>
            <span className={`text-right text-[13px] truncate ${now ? 'opacity-85' : 'text-mute'}`}>{s.targetWeightGrams ? w(s.targetWeightGrams) : ''}</span>
          </li>
        );
      })}
    </ol>
  );
};

/** The dial-in suggestion as a tap-to-read pop-up (phone layout). */
const DialInTip: React.FC<{ m: BrewModel }> = ({ m }) => (
  <InfoTip
    title="Dial-in"
    label={<span className="text-[11px] font-extrabold uppercase tracking-[0.08em]">Dial-in</span>}
    className="no-underline border border-ink px-2.5 min-h-[40px] shrink-0"
  >
    {runningAdvice(m.history, grindShort(m.setup.grind))}
  </InfoTip>
);

const FlowCell: React.FC<{ m: BrewModel }> = ({ m }) => {
  const { u, aimFlow } = useView(m);
  return (
    <div className="px-4 py-2.5 text-flow">
      <div className="label-caps !text-flow">Flow · aim</div>
      <div className="text-[30px] font-bold num leading-tight">
        {aimFlow !== undefined ? F.flow(aimFlow, u).value : '—'}
        <span className="text-[13px] font-medium ml-1 tracking-normal" style={{ fontStretch: '100%' }}>{aimFlow !== undefined ? F.flow(aimFlow, u).unit : 'no pour'}</span>
      </div>
    </div>
  );
};
