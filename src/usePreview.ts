import {
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { session } from './audio/index.ts';
export const shortcuts = [
  'a',
  'w',
  's',
  'e',
  'd',
  'f',
  't',
  'g',
  'y',
  'h',
  'u',
  'j',
  'k',
];
export type Bindings = Readonly<Record<number, string>>;
export const defaultBindings: Bindings = Object.fromEntries(
  shortcuts.map((key, i) => [60 + i, key])
);

/** A keyboard for local audition only. No synthetic events enter the MIDI stream. */
export function usePreview(
  onKey?: (pitch: number, down: boolean) => void,
  enabled = true,
  bindings: Bindings = defaultBindings
) {
  const listener = useRef(onKey);
  useLayoutEffect(() => {
    listener.current = onKey;
  }, [onKey]);
  const [pitches, setPitches] = useState<number[]>([]);
  const [last, setLast] = useState<number[]>([]);
  const pressed = useRef(new Map<string, number>());

  const release = useCallback((source: string) => {
    const pitch = pressed.current.get(source);
    if (pitch === undefined) return;
    pressed.current.delete(source);
    const remaining = new Set(pressed.current.values());
    if (!remaining.has(pitch)) {
      session.previewKey(pitch, false);
      listener.current?.(pitch, false);
    }
    setPitches([...remaining]);
  }, []);

  const press = useCallback(
    (source: string, pitch: number) => {
      if (pressed.current.get(source) === pitch) return;
      release(source);
      const down = new Set(pressed.current.values());
      pressed.current.set(source, pitch);
      if (down.has(pitch)) return;
      listener.current?.(pitch, true);
      setPitches([...down, pitch]);
      setLast([...down, pitch]);
      if (session.status === 'ready') session.previewKey(pitch, true);
      else {
        // A quick first tap can finish while the piano is still loading.
        const sources = pressed.current;
        void session.startSound().then(() => {
          if (sources !== pressed.current || session.status !== 'ready') return;
          if ([...sources.values()].includes(pitch)) session.previewKey(pitch, true);
          else session.tapPreview(pitch);
        });
      }
    },
    [release]
  );

  // Moving to a new bar can change the shortcuts before key-up. Keep
  // active sources until their actual release, even when bindings change.
  const bindingFor = useEffectEvent((key: string) =>
    Object.entries(bindings).find(([, k]) => k === key.toLowerCase())
  );
  useEffect(() => {
    if (!enabled) return;
    function down(e: KeyboardEvent) {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.repeat ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement ||
        document.querySelector('dialog[open], :popover-open')
      )
        return;
      const entry = bindingFor(e.key);
      if (entry) {
        e.preventDefault();
        press(e.code, Number(entry[0]));
      }
    }
    const up = (e: KeyboardEvent) => release(e.code);
    function reset() {
      for (const pitch of new Set(pressed.current.values()))
        session.previewKey(pitch, false);
      pressed.current = new Map();
      session.stopPreview();
      setPitches([]);
      setLast([]);
    }
    function blur() {
      for (const source of pressed.current.keys()) release(source);
      reset();
    }
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      reset();
    };
  }, [press, release, enabled]);

  return { pitches, last, press, release };
}
