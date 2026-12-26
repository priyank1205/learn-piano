import { Activity, lazy, Suspense, useEffect, useState } from 'react';
import { piece } from '../song/catalog.ts';
import { courses, isCourse } from '../song/course/plan.ts';
import Icon from '../Icon.tsx';
import { midi } from '../midi.ts';
import { practice } from '../drills/practice.ts';
import { LessonContext, type DailyLesson } from './lesson.ts';
import { tracks } from './coach.ts';
import type { DailyFlow } from './flow.ts';

const Workshop = lazy(() => import('../performance/Workshop.tsx'));
const BarRoom = lazy(() => import('../song/skills/BarRoom.tsx'));
const Reading = lazy(() => import('../reading/Reading.tsx'));
const Ear = lazy(() => import('../ear/Ear.tsx'));
const Theory = lazy(() => import('../theory/Theory.tsx'));
const Improv = lazy(() => import('../improv/Improv.tsx'));

export default function Spotlight({
  flow,
  update,
}: {
  flow: DailyFlow;
  update: () => void;
}) {
  const [context] = useState<DailyLesson>(() => ({
    pick: flow.work.lesson!,
    preview: flow.preview,
    write: practice.saveLesson,
    record: (outcome) => {
      flow.recordLesson(outcome);
      update();
    },
    leave: () => {
      flow.leaveLesson(performance.now());
      update();
      window.scrollTo(0, 0);
    },
    saving: (saving) => {
      flow.lessonSaving = saving;
      update();
    },
    pause: (value) => {
      flow.lessonPaused = value;
    },
  }));
  const { pick } = context;
  const place = flow.coach?.place;
  const [training, train] = useState(flow.coach?.rehearsal);
  const [apply, setApply] = useState(!!flow.coach?.adaptation?.apply);
  const [paused, setPaused] = useState(false);
  function pause(value: boolean) {
    context.pause(value);
    setPaused(value);
  }
  const [query] = useState(() => new URLSearchParams({ lesson: pick.id }));
  useEffect(() => {
    window.scrollTo(0, 0);
    const activity = () => flow.lessonActivity(performance.now());
    const off = flow.preview ? undefined : midi.subscribe(activity);
    function hide() {
      if (!training && !apply && document.hidden && pick.track === 'theory') {
        context.pause(true);
        setPaused(true);
      }
    }
    document.addEventListener('visibilitychange', hide);
    document.addEventListener('pointerdown', activity);
    window.addEventListener('keydown', activity);
    return () => {
      off?.();
      document.removeEventListener('visibilitychange', hide);
      document.removeEventListener('pointerdown', activity);
      window.removeEventListener('keydown', activity);
    };
  }, [flow, context, pick.track, apply, training]);
  if (training)
    return (
      <LessonContext.Provider value={context}>
        <Suspense fallback={<p role="status">Opening the passage…</p>}>
          <section className="pf training">
            <Workshop
              request={training}
              preview={flow.preview}
              recorded={(log) => {
                flow.recordRehearsal(log);
                update();
              }}
              close={() => {
                train(undefined);
                setApply(false);
                window.scrollTo(0, 0);
              }}
            />
          </section>
        </Suspense>
      </LessonContext.Provider>
    );
  if (apply && place) {
    const tempo =
      place.full && isCourse(place.song)
        ? courses[place.song].tempo
        : piece(place.song).tempo;
    return (
      <LessonContext.Provider value={context}>
        <Suspense fallback={<p role="status">Opening bar {place.bar}…</p>}>
          <BarRoom
            place={place}
            initial={pick.track}
            reason={flow.coach?.adaptation?.apply ? flow.coach.adaptation.why : undefined}
            preview={flow.preview}
            bpm={Math.max(36, Math.round(tempo * 0.6))}
            leave={context.leave}
            backToFocus={() => {
              setApply(false);
              window.scrollTo(0, 0);
            }}
            applied={(point, track) => {
              flow.recordBar(point, track);
              update();
            }}
          />
        </Suspense>
      </LessonContext.Provider>
    );
  }
  const over = flow.elapsed >= flow.budget;
  return (
    <LessonContext.Provider value={context}>
      <div className="coach-bridge">
        <span>
          <Icon name={tracks[pick.track].icon} />
          {pick.review ? 'Daily review' : 'Daily focus'} ·{' '}
          {flow.preview
            ? 'Unsaved preview'
            : over
              ? 'Finish this turn when ready'
              : 'About 2 min'}
        </span>
        {place && !paused && (
          <button
            className="apply-bar"
            disabled={flow.lessonSaving}
            onClick={() => setApply(true)}
          >
            <Icon name="sparkle" size={15} />
            Try in {piece(place.song).title} · Bar {place.bar}
          </button>
        )}
        {pick.track === 'theory' && (
          <button disabled={flow.lessonSaving} onClick={() => pause(!paused)}>
            <Icon name={paused ? 'play' : 'pause'} size={15} />
            {paused ? 'Resume' : 'Pause'}
          </button>
        )}
        <button disabled={flow.lessonSaving} onClick={context.leave}>
          {flow.work.outcome || flow.work.applied || over
            ? 'Next · Learn the phrase'
            : 'Skip for now'}
          <Icon name="arrow" size={15} />
        </button>
      </div>
      {!paused && (
        <details className="coach-reason">
          <summary>Why this lesson?</summary>
          {pick.reason}
        </details>
      )}
      <Suspense fallback={<p role="status">Opening {pick.title}…</p>}>
        {pick.track === 'reading' ? (
          <Reading />
        ) : pick.track === 'ear' ? (
          <Ear lab={false} />
        ) : pick.track === 'theory' ? (
          <>
            {paused && (
              <section className="daily-stage daily-paused">
                <h1>Take your time</h1>
                <p>Your practice clock is paused.</p>
              </section>
            )}
            <Activity mode={paused ? 'hidden' : 'visible'}>
              <Theory query={query} />
            </Activity>
          </>
        ) : (
          <Improv query={query} />
        )}
      </Suspense>
    </LessonContext.Provider>
  );
}
