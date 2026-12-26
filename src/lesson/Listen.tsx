import { compactScore } from '../keyboard/range.ts';
import { useProgressStore } from '../store/index.ts';
import { useEdition } from './score.ts';
import { useEffect, useState } from 'react';
import { session, useAudioTick } from '../audio/index.ts';
import Icon from '../Icon.tsx';
import { arrangement, example } from '../reading/music.ts';
import { useAudition } from '../song/useAudition.ts';
import { wholePage } from './music.ts';
import type { LessonPiece } from './plan.ts';

/** The whole piece at full speed, to know where it is going. */
export default function Listen({ piece }: { piece: LessonPiece }) {
  const edition = useEdition(piece.id, compactScore(useProgressStore().settings));
  const { prepare, busy, issue } = useAudition();
  const [end, setEnd] = useState(0);
  const now = useAudioTick(end > 0, 250);
  const playing = end > 0 && now < end;
  useEffect(() => {
    const hide = () => document.hidden && setEnd(0);
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, []);
  async function toggle() {
    setEnd(0);
    if (playing) return session.stopClip();
    if (!(await prepare(true))) return;
    const score = arrangement(wholePage(piece, piece.id, edition));
    setEnd(session.playClip(example(score, piece.tempo))?.endsAtMs ?? 0);
  }
  return (
    <>
      <button disabled={busy} onClick={() => void toggle()}>
        <Icon name={playing ? 'pause' : 'sound'} size={17} />{' '}
        {playing ? 'Stop' : 'Listen'}
      </button>
      {issue && <p role="alert">{issue}</p>}
    </>
  );
}
