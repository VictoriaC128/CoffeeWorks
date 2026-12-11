// A short, clear bell made with Web Audio (no sound file, nothing to license).
// It plays through the media volume; Settings → Step bell turns it off.

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

/** Call from a tap (e.g. Start brew) so later bells are allowed to play. */
export function unlockBell() {
  audio();
}

/** One strike: a few inharmonic partials with a quick attack and ~0.5 s decay. */
function strike(at: number, length = 0.5, pitch = 1320) {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + at;
  const master = a.createGain();
  master.gain.setValueAtTime(0.0001, t0);
  master.gain.exponentialRampToValueAtTime(0.55, t0 + 0.006);
  master.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
  master.connect(a.destination);
  // Bell-like partial ratios
  [[1, 1], [2.0, 0.45], [2.76, 0.32], [5.4, 0.16]].forEach(([ratio, amp]) => {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(pitch * ratio, t0);
    g.gain.setValueAtTime(amp, t0);
    o.connect(g).connect(master);
    o.start(t0);
    o.stop(t0 + length + 0.05);
  });
}

/** End of a step: one 0.5 s ring. */
export function ringStep() {
  strike(0, 0.5);
}

/** End of the last step: a slightly longer double ring. */
export function ringDone() {
  strike(0, 0.55);
  strike(0.28, 0.75, 1046);
}
