import { lazy, Suspense, useEffect, useState } from 'react';
import type { DailyTune } from '../book/Player.tsx';
import { bookPlan } from '../book/progress.ts';
import { tuneById } from '../book/tunes.ts';
import { practice } from '../drills/practice.ts';
import Icon from '../Icon.tsx';
import { midi } from '../midi.ts';
import { store } from '../store/index.ts';
import type { DailyFlow } from './flow.ts';

const StagePlayer = lazy(() => import('../curriculum/StagePlayer.tsx'));
const Player = lazy(() => import('../book/Player.tsx'));
const PieceSpot = lazy(() => import('../lesson/PieceSpot.tsx'));

/** Today’s tune or set piece, inside the daily session. */
export default function TuneSpot({
  flow,
  update,
}: {
  flow: DailyFlow;
  update: () => void;
}) {
  const [pick] = useState(() => flow.work.tune!);
  const tune = tuneById(pick.id);
  // Where the tune stood when it opened. The player tracks the rest.
  const [progress] = useState(() =>
    bookPlan(store.sessions, Date.now()).progress.find((p) => p.tune === tune)
  );
  const [daily] = useState<DailyTune>(() => ({
    write: practice.saveLesson,
    record: (outcome) => {
      flow.recordLesson(outcome);
      update();
    },
    saving: (saving) => {
      flow.lessonSaving = saving;
      update();
    },
  }));
  useEffect(() => {
    window.scrollTo(0, 0);
    const activity = () => flow.lessonActivity(performance.now());
    const off = flow.preview ? undefined : midi.subscribe(activity);
    document.addEventListener('pointerdown', activity);
    window.addEventListener('keydown', activity);
    return () => {
      off?.();
      document.removeEventListener('pointerdown', activity);
      window.removeEventListener('keydown', activity);
    };
  }, [flow]);
  function leave() {
    flow.leaveLesson(performance.now());
    update();
    window.scrollTo(0, 0);
  }
  const over = flow.elapsed >= flow.budget;
  const { section } = pick;
  const transfer = flow.coach?.adaptation?.transfer;
  const after = (
    <button className="primary" disabled={flow.lessonSaving} onClick={leave}>
      Next · Learn the phrase <Icon name="arrow" size={16} />
    </button>
  );
  return (
    <>
      <div className="coach-bridge">
        <span>
          <Icon name="song" />
          {pick.stagePiece || section
            ? pick.title
            : pick.review
              ? 'A tune you know'
              : 'Today’s tune'}{' '}
          ·{' '}
          {flow.preview
            ? 'Unsaved preview'
            : over
              ? 'Finish this turn when ready'
              : 'About ' + (pick.stagePiece || section ? 5 : 4) + ' min'}
        </span>
        <button disabled={flow.lessonSaving} onClick={leave}>
          {flow.work.outcome || over ? 'Next · Learn the phrase' : 'Skip for now'}
          <Icon name="arrow" size={15} />
        </button>
      </div>
      {transfer && !flow.work.outcome && (
        <p className="coach-transfer">
          <strong>{transfer.title}</strong> · {transfer.cue}
        </p>
      )}
      <Suspense fallback={<p role="status">Opening {pick.title}…</p>}>
        {pick.stagePiece ? (
          <StagePlayer
            id={pick.stagePiece}
            preview={flow.preview}
            daily={daily}
            after={after}
          />
        ) : section ? (
          <PieceSpot
            pick={{ ...pick, section }}
            preview={flow.preview}
            setPreview={() => {}}
            daily={daily}
            after={after}
          />
        ) : (
          tune &&
          progress && (
            <div className="reading tune">
              <Player
                tune={tune}
                progress={progress}
                preview={flow.preview}
                setPreview={() => {}}
                daily={daily}
                after={after}
              />
            </div>
          )
        )}
      </Suspense>
    </>
  );
}
