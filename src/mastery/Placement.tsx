import { lazy, Suspense, useState, useEffect } from 'react';
import { store, useProgressStore } from '../store/index.ts';
import { useMidiState } from '../midi.ts';
import { syllabus } from '../curriculum/syllabus.ts';
import { floors, type Course, type Placement } from '../curriculum/entry.ts';
import {
  placementAdvice,
  skillUrl,
  subjects,
  skillPlans,
  stepsFor,
  type Step,
} from './skills.ts';
import Icon from '../Icon.tsx';

const Reading = lazy(() => import('../reading/Reading.tsx'));
const Ear = lazy(() => import('../ear/Ear.tsx'));
const Theory = lazy(() => import('../theory/Theory.tsx'));
const Improv = lazy(() => import('../improv/Improv.tsx'));
const Technique = lazy(() => import('../technique/Technique.tsx'));
const Musicality = lazy(() => import('../musicality/Musicality.tsx'));

function usePlacement(course: Course) {
  const [saving, save] = useState(false);
  const [error, fail] = useState(false);
  async function choose(index?: number, via: Placement['via'] = 'choice') {
    save(true);
    fail(false);
    const path = store.settings.path;
    const placements = { ...path?.placements };
    if (index === undefined) delete placements[course];
    else placements[course] = { stage: syllabus[index]!.id, at: Date.now(), via };
    try {
      await store.writeSettings({ path: { ...path, placements } });
      window.location.replace(skillUrl(course) + '&saved');
    } catch {
      fail(true);
    } finally {
      save(false);
    }
  }
  return {
    saving,
    choose,
    error: error ? (
      <p role="alert">Couldn’t save this starting point. Try again.</p>
    ) : null,
  };
}

export function PickLevel({
  course,
  all,
  initial,
  custom,
}: {
  course: Course;
  all: Step[];
  initial: number;
  custom: boolean;
}) {
  const [index, set] = useState(initial);
  const { saving, error, choose } = usePlacement(course);
  const candidate = all[floors[course][index]!]!;
  return (
    <div className="fit-pick">
      <label>
        Starting point for {subjects[course].title.toLowerCase()}
        <select value={index} onChange={(e) => set(Number(e.currentTarget.value))}>
          {syllabus.map((s, i) => (
            <option key={s.id} value={i}>
              {i + 1} · {s.title}
            </option>
          ))}
        </select>
      </label>
      <h3>{candidate.title}</h3>
      <div className="fit-actions">
        <a className="action primary" href={skillUrl(course, index) + '&check'}>
          Try this level <Icon name="arrow" size={16} />
        </a>
        <button disabled={saving} onClick={() => void choose(index)}>
          Start here
        </button>
        {custom && (
          <button className="quiet" disabled={saving} onClick={() => void choose()}>
            Use path starting point
          </button>
        )}
      </div>
      <small>
        Only this skill changes. You keep your history. Skipped lessons stay unverified.
      </small>
      {error}
    </div>
  );
}

function Activity({ course, id }: { course: Course; id: string }) {
  const query = new URLSearchParams({ lesson: id });
  switch (course) {
    case 'reading':
      return <Reading level={id} assess />;
    case 'ear':
      return <Ear lab={false} lesson={id} assess />;
    case 'theory':
      return <Theory query={query} />;
    case 'improv':
      query.set('unlit', '');
      return <Improv query={query} />;
    case 'technique':
      return <Technique query={query} />;
    case 'musicality':
      return <Musicality query={query} />;
  }
}

// Reuse the complete course and its grader. Only a new, saved turn on the
// selected task can change the feedback, never a prior result or a preview.
export function SkillCheck({ course, index }: { course: Course; index: number }) {
  const s = useProgressStore();
  const device = useMidiState();
  const [start] = useState(Date.now);
  const [now, tick] = useState(start);
  useEffect(() => store.subscribe(() => tick(Date.now())), []);
  const { saving, error, choose } = usePlacement(course);
  const plans = skillPlans(s.settings, s.sessions, now);
  const step = stepsFor(plans, course)[floors[course][index]!]!;
  const outcome = step.latest && step.latest.ts >= start ? step.latest.result : undefined;
  const advice = outcome && placementAdvice(outcome, index);
  const rest = course === 'technique' && plans.technique.pause;
  const midiRequired = ['technique', 'reading', 'ear'].includes(course);
  const harder = outcome === 'independent' || outcome === 'listening';
  const other = harder ? index + 1 : index - 1;
  return (
    <>
      <div className="fit-check" data-result={!!advice}>
        <div className="fit-top">
          <a href={skillUrl(course)} className="text-link">
            <Icon name="previous" size={16} /> {subjects[course].title}
          </a>
          <small>Placement · Stage {index + 1}</small>
        </div>
        {rest ? (
          <p>Rest your hands today. Come back tomorrow for this movement.</p>
        ) : (
          <>
            <p role="status">{advice ? advice.message : subjects[course].instruction}</p>
            {!advice && midiRequired && !device.connectedInput && (
              <small>Screen preview only. Connect MIDI to measure this skill.</small>
            )}
            {advice && (
              <div className="fit-actions">
                <button
                  className="primary"
                  disabled={saving}
                  onClick={() => void choose(advice.stage, 'check')}
                >
                  Use stage {advice.stage + 1}
                </button>
                {syllabus[other] && (
                  <a className="text-link" href={skillUrl(course, other) + '&check'}>
                    {harder ? 'Try one harder' : 'Try one easier'}{' '}
                    <Icon name="arrow" size={15} />
                  </a>
                )}
              </div>
            )}
            {error}
          </>
        )}
      </div>
      {!rest && (
        <Suspense fallback={<p role="status">Opening {step.title}…</p>}>
          <Activity course={course} id={step.id} />
        </Suspense>
      )}
    </>
  );
}
