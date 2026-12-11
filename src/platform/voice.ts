// Voice control for the brew timer, using the phone's own speech recognition
// (@capacitor-community/speech-recognition; free). Listening runs in a loop of
// short utterances while voice is on. The connection is checked first so the
// user can be warned before mobile data is used.
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { Network } from '@capacitor/network';

export type VoiceCommand =
  | { kind: 'start' }
  | { kind: 'pause' }
  | { kind: 'finish' }
  | { kind: 'next' }
  | { kind: 'restart' }
  | { kind: 'yes' }
  | { kind: 'no' }
  | { kind: 'add'; seconds: number };

const UNITS: Record<string, number> = {
  zero: 0, one: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60 };

/** "5", "five", "twenty five", "twenty-five" → number */
export function wordsToNumber(s: string): number | null {
  const t = s.trim().toLowerCase().replace(/-/g, ' ');
  if (/^\d+(\.\d+)?$/.test(t)) return parseFloat(t);
  const parts = t.split(/\s+/).filter((w) => w !== 'and');
  let n = 0;
  let seen = false;
  for (const w of parts) {
    if (w in UNITS) { n += UNITS[w]; seen = true; } else if (w in TENS) { n += TENS[w]; seen = true; } else return null;
  }
  return seen ? n : null;
}

/** Turn what was heard into a command. Several alternatives are tried in order. */
export function parseCommand(heard: string[]): VoiceCommand | null {
  for (const raw of heard) {
    const t = ` ${raw.toLowerCase().replace(/[.,!?]/g, ' ').replace(/\s+/g, ' ')} `;
    const add = t.match(/ (?:add|plus|extend(?: by)?|give me) ((?:[a-z\d]+[ -]?){1,3}?) ?(second|seconds|sec|secs|minute|minutes)\b/);
    if (add) {
      const n = wordsToNumber(add[1]);
      if (n !== null && n > 0) return { kind: 'add', seconds: Math.min(600, Math.round(add[2].startsWith('min') ? n * 60 : n)) };
    }
    if (/ (restart|start over|reset)( the)?( brew| timer)? /.test(t)) return { kind: 'restart' };
    if (/ (start|begin|resume|go)( the)?( brew| brewing| timer)? /.test(t)) return { kind: 'start' };
    if (/ (stop|pause|hold|wait)( the)?( brew| brewing| timer)? /.test(t)) return { kind: 'pause' };
    if (/ (finish|done|end)( the)?( brew| brewing)? /.test(t)) return { kind: 'finish' };
    if (/ next( step)? /.test(t)) return { kind: 'next' };
    if (/ (yes|yeah|yep|confirm|do it) /.test(t)) return { kind: 'yes' };
    if (/ (no|cancel|keep brewing|never mind) /.test(t)) return { kind: 'no' };
  }
  return null;
}

export type Connection = 'wifi' | 'cellular' | 'none' | 'unknown';

export async function connection(): Promise<Connection> {
  try {
    const s = await Network.getStatus();
    if (!s.connected) return 'none';
    return s.connectionType === 'wifi' ? 'wifi' : s.connectionType === 'cellular' ? 'cellular' : 'unknown';
  } catch {
    return 'unknown';
  }
}

export function onConnectionChange(fn: (c: Connection) => void) {
  const p = Network.addListener('networkStatusChange', (s) => {
    fn(!s.connected ? 'none' : s.connectionType === 'wifi' ? 'wifi' : s.connectionType === 'cellular' ? 'cellular' : 'unknown');
  });
  return () => { void p.then((h) => h.remove()); };
}

/** Ask for the microphone. Returns false if speech recognition isn't available or is refused. */
export async function prepareVoice(): Promise<'ok' | 'unavailable' | 'denied'> {
  try {
    const { available } = await SpeechRecognition.available();
    if (!available) return 'unavailable';
    let p = await SpeechRecognition.checkPermissions();
    if (p.speechRecognition !== 'granted') p = await SpeechRecognition.requestPermissions();
    return p.speechRecognition === 'granted' ? 'ok' : 'denied';
  } catch {
    return 'unavailable';
  }
}

/**
 * Listen in a loop until stopped. Each round hears one short phrase.
 * Returns a stop function.
 */
export function listen(onHeard: (matches: string[]) => void, onError?: (e: unknown) => void): () => void {
  let on = true;
  const loop = async () => {
    while (on) {
      try {
        const r = await SpeechRecognition.start({ language: 'en-US', maxResults: 3, partialResults: false, popup: false });
        if (on && r.matches?.length) onHeard(r.matches);
      } catch (e) {
        // "No match" / silence ends a round; anything persistent is reported once and retried slowly
        if (!on) break;
        onError?.(e);
        await new Promise((res) => setTimeout(res, 400));
      }
    }
  };
  void loop();
  return () => {
    on = false;
    SpeechRecognition.stop().catch(() => undefined);
  };
}
