import { useEffect, useEffectEvent, useState } from 'react';
import { session, audio, useAudioTick } from '../audio/index.ts';
import { useAudition } from '../song/useAudition.ts';
import { notesOf, type Cell } from './music.ts';

export function useListen() {
  const { busy, issue, stop, prepare } = useAudition();
  const [problem, fail] = useState('');
  const [clip, set] = useState<{
    start: number;
    end: number;
    times: number[];
    offset: number;
  }>();
  const now = useAudioTick(!!clip, 36);
  const index = clip
    ? clip.offset +
      Math.max(
        0,
        clip.times.findLastIndex((t) => t * 1000 <= now - clip.start)
      )
    : -1;
  function halt() {
    stop();
    set(undefined);
  }
  async function hear(cells: Cell[], tempo = 83, click = false, offset = 0) {
    halt();
    fail('');
    const track = notesOf(cells, tempo, click);
    if (!(await prepare(true))) return;
    const player = session.playClip(track.notes);
    if (!player) {
      fail('Couldn’t play the example. Try again.');
      return;
    }
    set({
      start: player.startsAtMs,
      end: player.startsAtMs + track.length * 1000,
      times: track.starts,
      offset,
    });
  }
  const finish = useEffectEvent(halt);
  useEffect(() => {
    if (!clip) return;
    const timer = window.setTimeout(
      () => finish(),
      Math.max(0, clip.end - performance.now())
    );
    return () => window.clearTimeout(timer);
  }, [clip]);
  useEffect(() => {
    const before = audio.mode;
    session.setMode('dry');
    const hide = () => {
      if (document.hidden) finish();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish();
    };
    window.addEventListener('keydown', esc);
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.removeEventListener('keydown', esc);
      document.removeEventListener('visibilitychange', hide);
      session.panic();
      session.setMode(before);
    };
  }, []);
  return { busy, issue: problem || issue, halt, hear, prepare, index, playing: !!clip };
}
export type Player = ReturnType<typeof useListen>;
