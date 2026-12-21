import { useEffect, useRef, useState } from 'react';
import { session, useAudioTick, type ClipNote } from '../audio/index.ts';

export function useSound() {
  const pending = useRef({ id: 0 });
  const [track, set] = useState<{
    id: string;
    startsAtMs: number;
    endsAtMs: number;
    end?: () => void;
  }>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState('');
  const clock = useAudioTick(!!track, 38);
  function stop() {
    pending.current.id++;
    session.stopClip();
    set(undefined);
    wait(false);
  }
  useEffect(() => {
    const request = pending.current;
    function interrupt() {
      if (document.hidden) stop();
    }
    document.addEventListener('visibilitychange', interrupt);
    return () => {
      request.id++;
      session.stopClip();
      document.removeEventListener('visibilitychange', interrupt);
    };
  }, []);
  useEffect(() => {
    if (!track) return;
    const timer = window.setTimeout(
      () => {
        set(undefined);
        track.end?.();
      },
      Math.max(0, track.endsAtMs - performance.now() + 95)
    );
    return () => window.clearTimeout(timer);
  }, [track]);
  async function play(id: string, notes: ClipNote[], end?: () => void) {
    stop();
    fail('');
    if (track?.id === id) return;
    const ticket = pending.current.id;
    wait(true);
    try {
      await session.startSound();
      if (ticket !== pending.current.id) return;
      const playing = session.playClip(notes);
      if (!playing) throw new Error('Sound unavailable');
      set({ id, ...playing, end });
    } catch {
      if (ticket === pending.current.id)
        fail('Couldn’t start the piano. Check your sound and try again.');
    } finally {
      if (ticket === pending.current.id) wait(false);
    }
  }
  return {
    play,
    stop,
    busy,
    error,
    track: track?.id,
    position: track ? Math.max(0, (clock - track.startsAtMs) / 1000) : -1,
  };
}
export type Sound = ReturnType<typeof useSound>;
