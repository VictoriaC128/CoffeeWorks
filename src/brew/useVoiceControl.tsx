import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { useSettings } from '../settings/SettingsContext';
import { connection, listen, onConnectionChange, parseCommand, prepareVoice } from '../platform/voice';
import { hapticTap } from '../platform/native';
import { Btn, Sheet } from './ui';

export type VoiceCommand = NonNullable<ReturnType<typeof parseCommand>>;

/**
 * Voice control for a brew screen (Pro and Easy share it). Asks before using
 * mobile data, pauses if Wi-Fi drops to mobile data, and shows what it heard.
 * `onCommand` handles a command and returns the message to show (or null).
 */
export function useVoiceControl(onCommand: (cmd: VoiceCommand) => string | null, hint: string) {
  const { settings, setFlag } = useSettings();
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dataAsk, setDataAsk] = useState<null | 'cellular' | 'none'>(null);
  const [dontAsk, setDontAsk] = useState(false);
  const [heard, setHeard] = useState('');
  const stopListening = useRef<null | (() => void)>(null);
  const cellularOk = useRef(false);
  const handler = useRef(onCommand);
  handler.current = onCommand;

  const flash = useCallback((msg: string) => {
    setHeard(msg);
    window.setTimeout(() => setHeard((h) => (h === msg ? '' : h)), 2600);
  }, []);

  const stop = useCallback(() => { stopListening.current?.(); stopListening.current = null; setOn(false); }, []);
  const begin = useCallback(async () => {
    setBusy(true);
    const ok = await prepareVoice();
    setBusy(false);
    if (ok !== 'ok') { flash(ok === 'denied' ? 'Microphone permission is off. Turn it on in Android settings to use voice.' : 'Voice control isn’t available on this device.'); return; }
    setOn(true);
    flash(hint);
    stopListening.current = listen((matches) => {
      const cmd = parseCommand(matches);
      if (!cmd) return;
      hapticTap();
      const msg = handler.current(cmd);
      if (msg) flash(msg);
    });
  }, [flash, hint]);

  const toggle = useCallback(async () => {
    if (on) { stop(); return; }
    const c = await connection();
    if (c === 'none') { setDataAsk('none'); return; }
    if (c === 'cellular' && settings.voiceDataWarning && !cellularOk.current) { setDataAsk('cellular'); return; }
    void begin();
  }, [on, settings.voiceDataWarning, stop, begin]);

  // Switched from Wi-Fi to mobile data mid-brew: pause voice and ask first
  useEffect(() => onConnectionChange((c) => {
    if (stopListening.current && c === 'cellular' && settings.voiceDataWarning && !cellularOk.current) {
      stop();
      setDataAsk('cellular');
    }
  }), [settings.voiceDataWarning, stop]);
  useEffect(() => () => stopListening.current?.(), []);

  const ui = (
    <>
      {dataAsk && (
        <Sheet side={false} title={dataAsk === 'cellular' ? 'Voice control may use mobile data' : 'No internet connection'} onClose={() => setDataAsk(null)}
          footer={<>
            <Btn className="flex-1" onClick={() => setDataAsk(null)}>Cancel</Btn>
            <Btn variant="primary" className="flex-[1.4]" onClick={() => {
              if (dataAsk === 'cellular') { cellularOk.current = true; if (dontAsk) setFlag('voiceDataWarning', false); }
              setDataAsk(null);
              void begin();
            }}>{dataAsk === 'cellular' ? 'Use mobile data' : 'Try anyway'}</Btn>
          </>}>
          {dataAsk === 'cellular' ? (
            <>
              <p className="text-[14.5px] leading-snug">Voice control uses your phone’s speech service, which can send audio over the internet. Connect to Wi‑Fi to avoid data charges.</p>
              <button type="button" role="checkbox" aria-checked={dontAsk} onClick={() => setDontAsk((x) => !x)} className="mt-3 flex items-center gap-2.5 min-h-[48px] text-[14px] font-semibold">
                <i className={`w-5 h-5 border-[1.5px] border-ink flex items-center justify-center ${dontAsk ? 'bg-ink text-paper' : ''}`}>{dontAsk && <Check className="w-3.5 h-3.5" strokeWidth={3} />}</i>
                Don’t ask again on mobile data
              </button>
            </>
          ) : (
            <p className="text-[14.5px] leading-snug">Voice control needs Wi‑Fi or mobile data, unless your phone has the offline English voice pack (Android Settings → Google → Voice → Offline speech recognition).</p>
          )}
        </Sheet>
      )}
      {heard && <div role="status" className="fixed left-1/2 -translate-x-1/2 top-[calc(var(--safe-top)+12px)] z-50 bg-ink text-paper px-4 py-2.5 text-[14px] font-semibold max-w-[92vw] text-center">{heard}</div>}
    </>
  );

  return { on, busy, toggle: () => void toggle(), flash, ui };
}
