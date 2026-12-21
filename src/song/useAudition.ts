import { useEffect, useRef, useState } from 'react';
import { session, useAudioTick, type ClipNote } from '../audio/index.ts';
import { midi } from '../midi.ts';
import { piece, type SongId } from './catalog.ts';
import { score, clip, finale, phraseOf, parts, type Step } from './score.ts';

// Only one audition owns the piano. Invalidate even a pending sound-bank
// load when the listener switches tracks, leaves the page or hides the tab.
export function useAudition() {
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState('');
  const disconnected =
    'Connect your keyboard by USB, then try again. You can also play on screen.';
  const [listening, setListening] = useState<{
    startsAtMs: number;
    endsAtMs: number;
    stage: number;
    song: SongId;
    steps: Step[];
  }>();
  const request = useRef({ id: 0 });
  const tick = useAudioTick(!!listening, 50);
  const progress = listening
    ? Math.max(
        0,
        Math.min(
          1,
          (tick - listening.startsAtMs) / (listening.endsAtMs - listening.startsAtMs)
        )
      )
    : 0;
  // Advance the chapter on its actual downbeat, even with a pickup
  // or a short final bar. Clip end time includes the audio release.
  let playing: number | undefined;
  if (listening && listening.steps.length) {
    const { stage, song, steps, startsAtMs } = listening;
    const at =
      steps[0]!.at + (Math.max(0, tick - startsAtMs) * piece(song).tempo) / 60000;
    playing =
      stage === finale
        ? phraseOf(steps.findLast((s) => s.at <= at) ?? steps[0]!)
        : Math.floor(stage / parts.length);
  }
  function stop() {
    request.current.id++;
    session.stopClip();
    setListening(undefined);
    setBusy(false);
  }
  useEffect(() => {
    const pending = request.current;
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      pending.id++;
      session.stopClip();
      document.removeEventListener('visibilitychange', hide);
    };
  }, []);
  useEffect(() => {
    if (!listening) return;
    const timer = window.setTimeout(
      stop,
      Math.max(0, listening.endsAtMs - performance.now() + 180)
    );
    return () => window.clearTimeout(timer);
  }, [listening]);

  async function prepare(preview: boolean) {
    stop();
    const id = request.current.id;
    setIssue('');
    setBusy(true);
    if (preview) await session.startSound();
    else await session.start();
    if (request.current.id !== id) return false;
    setBusy(false);
    if (!preview && !midi.connectedInput) {
      setIssue(midi.error || disconnected);
      return false;
    }
    if (session.status !== 'ready') {
      setIssue(session.error || 'Couldn’t start the piano. Try again.');
      return false;
    }
    return true;
  }
  async function listenScore(song: SongId, notes: ClipNote[]) {
    if (listening) {
      stop();
      return;
    }
    if (!(await prepare(true))) return;
    const playback = session.playClip(notes);
    if (playback) setListening({ ...playback, stage: 0, song, steps: [] });
    else setIssue('Couldn’t play the score. Try again.');
  }
  async function listen(song: SongId, stage = finale) {
    if (listening?.song === song && listening.stage === stage) {
      stop();
      return;
    }
    if (!(await prepare(true))) return;
    const steps = score(stage, song);
    const playback = session.playClip(clip(steps, piece(song).tempo));
    if (playback) setListening({ ...playback, stage, song, steps });
    else setIssue('Couldn’t play this part. Try again.');
  }
  return {
    busy,
    issue,
    disconnected,
    listening,
    playing,
    progress,
    prepare,
    listen,
    listenScore,
    stop,
  };
}
