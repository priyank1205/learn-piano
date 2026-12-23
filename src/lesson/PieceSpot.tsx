import { useState } from 'react';
import type { DailyTune } from '../book/Player.tsx';
import type { ReactNode } from 'react';
import { store } from '../store/index.ts';
import Lesson from './Lesson.tsx';
import { taughtPiece } from './pieces/index.ts';
import { setPlan } from './progress.ts';
import { useEngraved } from './score.ts';
import type { PiecePick } from './today.ts';

/** One section of a set piece, inside another session. */
export default function PieceSpot({
  pick,
  preview,
  setPreview,
  daily,
  visitRef,
  after,
}: {
  pick: PiecePick;
  preview: boolean;
  setPreview: (preview: boolean) => void;
  daily?: DailyTune;
  visitRef?: { current: string | undefined };
  after: ReactNode;
}) {
  const piece = taughtPiece(pick.id)!;
  useEngraved(piece.id);
  // Where the piece stood when it opened. The lesson tracks the rest.
  const [progress] = useState(() => {
    const p = setPlan(store.sessions, Date.now()).find((p) => p.piece === piece)!;
    return p.sections.find((s) => s.id === pick.section) ?? p.whole;
  });
  return (
    <div className="reading tune piece">
      <Lesson
        piece={piece}
        progress={progress}
        preview={preview}
        setPreview={setPreview}
        daily={daily}
        visitRef={visitRef}
        after={after}
      />
    </div>
  );
}
