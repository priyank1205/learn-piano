import { useState } from 'react';
import type { DailyTune } from '../book/Player.tsx';
import type { ReactNode } from 'react';
import { store } from '../store/index.ts';
import Lesson from './Lesson.tsx';
import { useLesson } from './open.ts';
import type { PieceId } from './plan.ts';
import { pieceAttempts, pieceProgress } from './progress.ts';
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
  const piece = useLesson(pick.id as PieceId, pick.diploma);
  // Where the piece stood when it opened. The lesson tracks the rest.
  const [progress] = useState(() => {
    const p = pieceProgress(piece, pieceAttempts(store.sessions), Date.now());
    return p.sections.find((s) => s.id === pick.section) ?? p.whole;
  });
  return (
    <div className="reading tune piece">
      <Lesson
        piece={piece}
        progress={progress}
        initialBar={pick.focusBar}
        preview={preview}
        setPreview={setPreview}
        daily={daily}
        visitRef={visitRef}
        after={after}
      />
    </div>
  );
}
