import { startToday } from '../daily/start.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { session, audio, useAudioSession } from '../audio/index.ts';
import { coachedPlan, tracks } from '../daily/coach.ts';
import { useMidiState } from '../midi.ts';
import { counts, store, useProgressStore } from '../store/index.ts';
import { keyName } from '../theory.ts';
import Icon from '../Icon.tsx';
import { Welcome, Warmup } from './Welcome.tsx';
import Challenge from './Challenge.tsx';
import Breakthrough from './Lesson.tsx';
import {
  answer,
  fingerprint,
  freshRun,
  goals,
  lessonFor,
  nextProbe,
  skills,
  stages,
  startNew,
  type Finding,
  type FirstRun,
  type FirstSession,
  type Skill,
} from './profile.ts';
import './first.css';

function Goals({ run, move }: { run: FirstRun; move: (r: FirstRun) => void }) {
  return (
    <section className="first-narrow goals">
      <div className="date-line">
        <Icon name="sparkle" /> Your goals
      </div>
      <h1>What would you love to do?</h1>
      <p>Pick as many as you like. I’ll use these to shape your practice.</p>
      <div className="goal-options">
        {goals.map((g) => {
          const selected = run.goals.includes(g.id);
          return (
            <button
              key={g.id}
              aria-pressed={selected}
              onClick={() => {
                const picked = selected
                  ? run.goals.filter((id) => id !== g.id)
                  : [...run.goals, g.id];
                move({ ...run, goals: picked });
              }}
            >
              <Icon name={g.icon} size={21} />
              {g.label}
              <span>{selected && <Icon name="check" size={15} />}</span>
            </button>
          );
        })}
      </div>
      <div className="first-actions">
        <button className="primary" onClick={() => move({ ...run, stage: 'free' })}>
          {run.goals.length ? 'Continue' : 'Help me discover it'} <Icon name="arrow" />
        </button>
      </div>
    </section>
  );
}

function Fingerprint({
  run,
  review,
  next,
  retake,
}: {
  run: FirstRun;
  review: boolean;
  next: () => void;
  retake: () => void;
}) {
  const s = useProgressStore();
  const levels = fingerprint(run, s.recentReps);
  const focus = lessonFor(run);
  const seen = run.observation;
  const none = !Object.values(levels).length;
  const list = Object.keys(skills) as Skill[];
  const strength =
    list.find((k) => levels[k] === 'Fluent') ?? list.find((k) => levels[k] === 'Strong');
  const insight = strength ? skills[strength] + ' stood out. ' : '';
  return (
    <section className="first-narrow report">
      <div className="date-line">
        <Icon name="waveform" />{' '}
        {run.preview ? 'On-screen preview' : 'Your starting point'}
      </div>
      <h1>Your musical fingerprint</h1>
      <p>
        {run.preview && none
          ? 'You explored the exercises on screen. Connect a MIDI keyboard to measure your playing.'
          : none
            ? 'We can fill this in as you practise. Start wherever feels comfortable.'
            : insight + 'These early estimates will change as you practise.'}
      </p>
      <dl className="skill-results">
        {list.map((key) => (
          <div key={key}>
            <dt>{skills[key]}</dt>
            <dd data-level={levels[key]}>
              {levels[key] ??
                (run.preview && run.answers[key] && run.answers[key] !== 'Skipped'
                  ? 'Previewed'
                  : 'Not sampled yet')}
            </dd>
          </div>
        ))}
      </dl>
      {seen && seen.low !== seen.high && (
        <div className="observation">
          In free play you covered {keyName(seen.low)} to {keyName(seen.high)}
          {seen.bothRegisters ? ' across both registers' : ''}
          {seen.changes > 0 ? ' and moved between chords' : ''}.
        </div>
      )}
      <div className="first-actions">
        {review ? (
          <>
            <a className="action primary" href="#/plan">
              View my plan <Icon name="arrow" />
            </a>
            <button className="plain" onClick={retake}>
              <Icon name="repeat" /> Take again
            </button>
          </>
        ) : (
          <>
            <button className="primary" onClick={next}>
              Try a lesson · {skills[focus]} <Icon name="arrow" />
            </button>
          </>
        )}
      </div>
    </section>
  );
}

function Plan({
  run,
  review,
  retake,
}: {
  run: FirstRun;
  review: boolean;
  retake: () => void;
}) {
  const s = useProgressStore();
  const now = usePracticeTime();
  const { focus, pick, tune } = coachedPlan(
    { ...s.settings, firstSession: { profile: run } },
    s.recentReps,
    s.sessions,
    now
  );
  const steps = [
    { label: 'Warm-up & review', minutes: 2, skill: 'keys' },
    tune
      ? { label: 'A tune · ' + tune.title, skill: 'tune', minutes: 4 }
      : {
          label: tracks[pick!.track].name + ' · ' + pick!.title,
          skill: pick!.track,
          minutes: 2,
        },
    {
      label: skills[focus] + ' · Play, vary & compare',
      skill: focus,
      minutes: tune ? 4 : 6,
    },
  ];
  const device = useMidiState();
  const sound = useAudioSession();
  const ready = device.connectedInput && sound.status === 'ready';
  const chosen = goals
    .filter((goal) => run.goals.includes(goal.id))
    .map((g) => g.label.toLowerCase().replace('my ', 'your '));
  return (
    <section className="first-narrow plan-reveal">
      <div className="date-line">
        <Icon name="moon" /> Next practice · 10 min
      </div>
      <h1>
        {review && s.sessions.some(counts)
          ? 'Your practice plan'
          : 'Your first plan is ready'}
      </h1>
      <p>
        {chosen.length
          ? 'This plan helps you ' + new Intl.ListFormat('en').format(chosen) + '.'
          : 'Start with a warm-up, then try one skill at a time.'}
      </p>
      <ol className="plan-steps">
        {steps.map((block, i) => (
          <li key={block.label}>
            <span className="plan-symbol">
              <Icon
                name={
                  i === 1 && !tune
                    ? tracks[pick!.track].icon
                    : block.skill === 'ear'
                      ? 'ear'
                      : block.skill === 'rhythm'
                        ? 'metronome'
                        : 'piano'
                }
                size={23}
              />
            </span>
            <div>
              <small>{['Ease in', 'Main focus', 'Make music'][i]}</small>
              {block.label}
            </div>
            <span>{block.minutes} min</span>
          </li>
        ))}
      </ol>
      <div className="first-actions">
        <a className="action primary" href="#/daily?start" onClick={() => startToday()}>
          <Icon name="play" size={16} />
          Practise
        </a>
        {run.goals.includes('improv') ? (
          <a className="action" href="#/improv">
            Try improvising
          </a>
        ) : (
          <a className="action" href="#/play">
            Just play
          </a>
        )}
      </div>
      <div className="observation">
        {!ready ? 'Guided practice uses a MIDI keyboard. ' : ''}Find this plan in{' '}
        <a href="#/journey">Journey</a>, <a href="#/path">view your learning path</a>,{' '}
        <a href="#/roadmap?skills">check your individual skills</a>,{' '}
        <a href="#/path?choose">start further along</a> or{' '}
        <a href="#/practice-plan">practise individual drills</a>.
      </div>
      {run.preview && (
        <button className="plain" onClick={retake}>
          Take the MIDI assessment
        </button>
      )}
    </section>
  );
}

export default function FirstSessionPage({ route }: { route: string }) {
  const s = useProgressStore();
  const saved = s.settings.firstSession;
  const review = route !== '/first' && !!saved?.profile;
  const [run, setRun] = useState<FirstRun>(() =>
    review
      ? { ...saved!.profile!, stage: route === '/plan' ? 'plan' : 'profile' }
      : (saved?.draft ?? freshRun(saved?.profile?.goals))
  );
  const [error, setError] = useState(false);
  const device = useMidiState();
  const sound = useAudioSession();
  const screen = useRef<HTMLDivElement>(null);
  const step = run.stage;
  const index = stages.indexOf(step);
  const probe = nextProbe(run);
  const playing = step === 'free' || step === 'check' || step === 'lesson';
  const needsDevice =
    playing && !run.preview && (!device.connectedInput || sound.status !== 'ready');
  const needsSound = playing && run.preview && sound.status !== 'ready';
  const page = needsDevice
    ? 'reconnect'
    : needsSound
      ? 'sound'
      : step === 'check'
        ? probe?.skill + String(probe?.difficulty)
        : step;
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    const title = screen.current?.querySelector('h1');
    if (title) {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    }
  }, [page]);
  useEffect(() => {
    const previous = audio.mode;
    session.setMode('dry');
    return () => {
      session.stopPulse();
      session.panic();
      session.setMode(previous);
    };
  }, []);

  function persist(value: FirstSession) {
    void store.writeSettings({ firstSession: value }).catch(() => setError(true));
  }
  function move(next: FirstRun) {
    setRun(next);
    const profile = store.settings.firstSession?.profile;
    if (next.stage === 'plan') {
      // An on-screen tour must never displace a measured fingerprint.
      const kept = next.preview && profile && !profile.preview ? profile : next;
      persist({ profile: kept });
      window.location.replace('#/plan');
    } else persist({ draft: next, profile });
  }
  function leave() {
    if (!review && step !== 'plan')
      persist({ ...store.settings.firstSession, draft: run });
    window.location.hash = '/';
  }
  function retake() {
    move(freshRun(run.goals));
    window.location.hash = '/first';
  }
  function finish(finding?: Finding) {
    const latest = finding ? answer(run, finding, Date.now()) : run;
    move({ ...latest, followUp: undefined, stage: 'profile', measuredAt: Date.now() });
  }
  return (
    <div className="first-session">
      <header>
        <div className="masthead">
          <button className="brand" onClick={leave} aria-label="Learn Piano home">
            <img src="/favicon.svg" alt="" width={33} height={33} /> Learn Piano
          </button>
          {!review && (
            <div
              className="stage-track"
              role="progressbar"
              aria-label="First session"
              aria-valuemin={1}
              aria-valuemax={stages.length}
              aria-valuenow={index + 1}
              aria-valuetext={
                [
                  'Sound check',
                  'Goals',
                  'Free play',
                  'Skill assessment',
                  'Musical fingerprint',
                  'Guided lesson',
                  'Practice plan',
                ][index]
              }
            >
              {stages.map((stage, i) => (
                <span key={stage} className={i <= index ? 'lit' : ''} />
              ))}
            </div>
          )}
          <button className="plain" onClick={leave}>
            {review || step === 'plan'
              ? 'Back home'
              : index === 0
                ? 'Skip for now'
                : 'Save & exit'}{' '}
            <Icon name="close" size={17} />
          </button>
        </div>
      </header>
      <main>
        {error && (
          <p role="alert">
            Unable to save to this browser. Keep this tab open while you play.
          </p>
        )}
        {run.preview && !review && playing && (
          <div className="preview-ribbon">
            Preview only · No ratings{' '}
            <button className="switch-input" onClick={retake}>
              Start with MIDI
            </button>
          </div>
        )}
        <div className="first-page" ref={screen} key={page}>
          {needsDevice ? (
            <Welcome resume />
          ) : needsSound ? (
            <section className="first-prompt">
              <h1>Ready to pick up here?</h1>
              <p>
                {sound.error ?? 'Start piano sound to continue the on-screen preview.'}
              </p>
              <button
                className="primary"
                disabled={sound.status === 'starting'}
                onClick={() => void session.startSound()}
              >
                {sound.status === 'starting' ? 'Loading…' : 'Resume preview'}
              </button>
            </section>
          ) : step === 'connect' ? (
            <Welcome onReady={(preview) => move({ ...run, stage: 'goals', preview })} />
          ) : step === 'goals' ? (
            <Goals run={run} move={move} />
          ) : step === 'free' ? (
            <Warmup
              preview={run.preview}
              done={(observation) => move({ ...run, observation, stage: 'check' })}
              isNew={() => move(startNew(run, Date.now()))}
            />
          ) : step === 'check' && probe ? (
            <Challenge
              probe={probe}
              preview={run.preview}
              done={(finding) => move(answer(run, finding, Date.now()))}
              finish={finish}
            />
          ) : step === 'profile' ? (
            <Fingerprint
              run={run}
              review={review}
              next={() => move({ ...run, stage: 'lesson' })}
              retake={retake}
            />
          ) : step === 'lesson' ? (
            <Breakthrough run={run} done={() => move({ ...run, stage: 'plan' })} />
          ) : (
            <Plan run={run} review={review} retake={retake} />
          )}
        </div>
      </main>
    </div>
  );
}
