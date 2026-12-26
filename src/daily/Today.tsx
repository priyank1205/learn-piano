import { useState } from 'react';
import Icon from '../Icon.tsx';
import { selected } from '../live/plan.ts';
import CheckpointCard from '../mastery/Checkpoint.tsx';
import { afterDays } from '../mastery/progression.ts';
import { examPlan } from '../exam/plan.ts';
import { artwork } from '../song/catalog.ts';
import { store, useProgressStore, type Settings } from '../store/index.ts';
import TakePlayer from './TakePlayer.tsx';
import { demonstration } from './music.ts';
import { phraseFor } from './etudes.ts';
import { adjust, begin, planDay, reflect, type DayPlan, type Today } from './schedule.ts';
import './today.css';

const date = new Intl.DateTimeFormat('en', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});
type Props = { day: DayPlan; now: number };

function useSave() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function save(patch: Partial<Settings>, href?: string) {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      await store.writeSettings(patch);
      if (href) window.location.hash = href;
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return {
    busy,
    save,
    error: error && <p role="alert">Couldn’t save that change. Please try again.</p>,
  };
}

export function AdjustToday({ day, now }: Props) {
  const s = useProgressStore().settings;
  const { busy, save, error } = useSave();
  const { today, windowMinutes, extended } = day;
  const p = selected(s.live, undefined, s.songGoal);
  const change = (patch: Today) =>
    void save(
      { coach: adjust(s.coach, now, patch) },
      day.routine && !patch.rest ? '#/daily?routine' : '#/daily'
    );
  if (day.bookmark)
    return (
      <div className="return-options">
        <p>Your earlier work is saved. A new start won’t erase it.</p>
        <div className="day-controls">
          <button disabled={busy} onClick={() => change({ dismissed: day.bookmark!.id })}>
            Finish for today
          </button>
          <a className="text-link" href="#/daily?routine">
            Start a fresh session
          </a>
          <button disabled={busy} onClick={() => change({ rest: true })}>
            Rest my hands
          </button>
        </div>
        {error}
      </div>
    );
  const studios: [string, boolean | undefined, (active: boolean) => Partial<Settings>][] =
    [
      [
        'Independent artistry',
        s.independent?.active,
        (active) => ({ independent: { ...s.independent, active } }),
      ],
      [
        'Concert-level independence',
        s.independence?.active,
        (active) => ({ independence: { ...s.independence, active } }),
      ],
      [
        'Musicianship',
        s.musicianship?.active,
        (active) => ({ musicianship: { ...s.musicianship, active } }),
      ],
      ['Diploma', s.diploma?.active, (active) => ({ diploma: { ...s.diploma, active } })],
      [
        'Expression',
        s.musicality?.expression?.active,
        (active) => ({
          musicality: {
            ...s.musicality,
            expression: { ...s.musicality?.expression, active },
          },
        }),
      ],
      [
        'Ensemble',
        s.ensemble?.active,
        (active) => ({ ensemble: { ...s.ensemble, active } }),
      ],
      [
        'Live performance',
        s.live?.active,
        (active) => ({ live: { ...s.live, active, current: p.key } }),
      ],
      [
        'Concert readiness',
        !!s.concert?.pinned,
        (active) => ({ concert: { ...s.concert, pinned: active ? p.key : undefined } }),
      ],
    ];
  return (
    <div className="day-choices">
      <div className="day-controls" role="group" aria-label="Available time">
        <span>
          <Icon name="clock" size={16} /> Time available
        </span>
        {(extended ? [3, 10, 20, 30, 45, 60] : [3, 10]).map((n) => (
          <button
            key={n}
            disabled={busy}
            aria-pressed={windowMinutes === n}
            onClick={() => change({ minutes: n })}
          >
            {n} min
          </button>
        ))}
      </div>
      {day.total < windowMinutes && (
        <p>Today’s lesson takes {day.total} min. You can stop there.</p>
      )}
      <details>
        <summary>
          <Icon name="sliders" size={16} /> Adjust today
          {today.partner ? ' · Partner' : ''}
          {today.teacher ? ' · Teacher' : ''}
          {today.audience ? ' · Audience' : ''}
        </summary>
        <div className="day-controls">
          <span>Who’s here today?</span>
          {(
            [
              ['partner', 'Partner'],
              ['audience', 'Audience'],
              ['teacher', 'Teacher or reviewer'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              disabled={busy}
              aria-pressed={!!today[k]}
              onClick={() => change({ [k]: !today[k] })}
            >
              {label}
            </button>
          ))}
          <button disabled={busy} onClick={() => change({ rest: true })}>
            Rest my hands
          </button>
        </div>
        <p>Time and company reset tomorrow. Leave everyone off to practise solo.</p>
        <details>
          <summary>Studios in my rotation · {studios.filter((x) => x[1]).length}</summary>
          <div className="day-controls">
            {studios.map(([name, on, patch]) => (
              <button
                key={name}
                disabled={busy}
                aria-pressed={!!on}
                onClick={() => void save(patch(!on), '#/daily')}
              >
                {name}
              </button>
            ))}
          </div>
          <p>
            These choices stay on for future sessions.{' '}
            <a className="text-link" href="#/live">
              Choose a work or set a performance date
            </a>
          </p>
        </details>
      </details>
      {error}
    </div>
  );
}

function Finish({ day, now }: Props) {
  const s = useProgressStore();
  const { last } = day;
  const next = planDay({
    settings: s.settings,
    rows: s.sessions,
    reps: s.recentReps,
    now: afterDays(now, 1),
  });
  return (
    <>
      <p>{day.detail}</p>
      {last?.due && (
        <strong>
          {last.outcome === 'again' ? 'Try again' : 'Recheck without help'} ·{' '}
          {date.format(last.due)}
        </strong>
      )}
      {(!last?.due || last.due > afterDays(now, 1)) && (
        <p>
          {next.free ? 'If you play tomorrow' : 'Tomorrow'} · {next.title}
        </p>
      )}
      <div className="checkpoint-actions">
        <a href="#/" className="action primary">
          Finish for today <Icon name="check" size={16} />
        </a>
        <a href="#/daily?routine" className="text-link">
          Extra practice
        </a>
      </div>
    </>
  );
}

export function TodayFocus({ day, now }: Props) {
  const s = useProgressStore();
  const { busy, save, error } = useSave();
  const { mode, lead, coach, total } = day;
  const previous = s.settings.coach;
  const task = lead;
  const proof = task?.href.includes('&proof');
  const repair =
    mode === 'resume' && task?.href.startsWith('#/exam?')
      ? examPlan(s.sessions, now)
          .stages.flatMap((st) => st.status)
          .find(
            (p) =>
              p.repair &&
              (task.href === p.repair.link || task.href.startsWith(p.repair.link + '&'))
          )?.repair
      : undefined;
  const start = () => {
    if (task) void save({ coach: begin(previous, now, task, total) }, task.href);
  };
  const finish = (result: 'steady' | 'again' | 'skip') =>
    void save({ coach: reflect(previous, now, result) }, '#/daily');
  const regular = day.upper ? total : day.minutes;
  const alternative = (
    <a className="text-link" href={'#/daily?routine&minutes=' + regular}>
      Regular practice · {regular} min
    </a>
  );
  const latest = s.sessions.findLast((r) => r.daily?.performance?.latest)?.daily
    ?.performance?.latest;
  const title =
    mode === 'resume'
      ? repair || proof
        ? 'Your next step'
        : 'How did it go?'
      : mode === 'focus'
        ? 'One step for today'
        : day.title;
  const opening = total === 3 ? 0 : total >= 30 ? 3 : 1;
  const closing = total >= 30 ? 2 : 1;
  return (
    <main className="checkpoint-visit">
      <h1>{title}</h1>
      {mode === 'focus' && task?.area === 'stage' && coach.checkpoint ? (
        <CheckpointCard
          check={coach.checkpoint}
          now={now}
          onStart={start}
          alternative={alternative}
        />
      ) : (
        <section
          className="checkpoint"
          style={artwork(s.settings.songGoal ?? 'after-hours')}
        >
          <div className="checkpoint-body">
            <div className="date-line">
              <Icon name={mode === 'done' ? 'check' : 'moon'} size={17} />
              {task ? task.label : mode === 'rest' ? 'Rest day' : 'Daily coach'}
            </div>
            {mode === 'done' ? (
              <Finish day={day} now={now} />
            ) : mode === 'rest' ? (
              <>
                <p>{day.detail}</p>
                <TakePlayer
                  latest={latest}
                  example={
                    latest
                      ? undefined
                      : {
                          label: 'Listen to a phrase',
                          notes: demonstration(
                            phraseFor(coach.focus, coach.alternate, coach.etude?.id).cues,
                            coach.etude?.pace ?? 72
                          ),
                        }
                  }
                />
                <div className="checkpoint-actions">
                  <a href="#/" className="action primary">
                    Finish for today <Icon name="check" size={16} />
                  </a>
                  {!day.pause && (
                    <button
                      disabled={busy}
                      onClick={() =>
                        void save(
                          { coach: adjust(previous, now, { rest: false }) },
                          '#/daily'
                        )
                      }
                    >
                      Change rest day
                    </button>
                  )}
                </div>
              </>
            ) : (
              task && (
                <>
                  <div aria-live="polite">
                    <h2>{repair?.title ?? task.title}</h2>
                    <strong>{repair?.action ?? task.cue}</strong>
                    <p>
                      {mode === 'resume'
                        ? proof
                          ? 'Only the saved check changes your skill evidence. You can finish here.'
                          : repair
                            ? 'Your playing sets the next step. Finishing here leaves your exam result unchanged.'
                            : 'Choose how that felt. This helps plan your next session.'
                        : task.why}
                    </p>
                  </div>
                  {mode === 'resume' ? (
                    <>
                      <div className="checkpoint-actions">
                        <button
                          className="action primary"
                          disabled={busy}
                          onClick={() => finish('steady')}
                        >
                          {repair || proof
                            ? 'Finish for today'
                            : task.area === 'teacher' && !task.retest
                              ? 'Rehearsed · recheck in 2 days'
                              : 'Felt secure'}
                        </button>
                        {!repair && !proof && (
                          <button disabled={busy} onClick={() => finish('again')}>
                            Try again tomorrow
                          </button>
                        )}
                      </div>
                      <div className="checkpoint-actions">
                        <a
                          className="text-link"
                          href={task.href.startsWith('#/') ? task.href : '#/'}
                        >
                          Back to lesson <Icon name="arrow" size={15} />
                        </a>
                        <details className="day-stop">
                          <summary>Need to stop or skip?</summary>
                          <button
                            disabled={busy}
                            onClick={() =>
                              void save(
                                {
                                  coach: adjust({ ...previous, visit: undefined }, now, {
                                    rest: true,
                                  }),
                                },
                                '#/daily'
                              )
                            }
                          >
                            Rest my hands
                          </button>
                          <button disabled={busy} onClick={() => finish('skip')}>
                            Didn’t practise · skip today
                          </button>
                        </details>
                      </div>
                    </>
                  ) : (
                    <>
                      <details className="day-stop">
                        <summary>How to spend {total} minutes</summary>
                        <ol className="day-beats" aria-label="Suggested timing">
                          {opening > 0 && (
                            <li>
                              <span>{opening} min</span>
                              {task.retest || task.area === 'validation'
                                ? 'Recall the goal'
                                : 'Settle in'}
                            </li>
                          )}
                          <li>
                            <span>Up to {total - opening - closing} min</span>
                            {task.whole
                              ? 'One whole run'
                              : task.retest
                                ? 'One unassisted take'
                                : task.area === 'artistry'
                                  ? 'Work on your reading'
                                  : task.area === 'musicianship'
                                    ? 'Develop one idea'
                                    : task.area === 'ensemble'
                                      ? 'Practise the cue'
                                      : task.area === 'expression'
                                        ? 'Compare two readings'
                                        : task.area === 'teacher'
                                          ? 'Loop the phrase'
                                          : 'One focused try'}
                          </li>
                          <li>
                            <span>{closing} min</span>Reflect & finish
                          </li>
                        </ol>
                      </details>
                      <div className="checkpoint-actions">
                        <button
                          className="action primary"
                          disabled={busy}
                          onClick={start}
                        >
                          Start{' '}
                          {task.retest
                            ? 'recheck'
                            : task.whole
                              ? 'performance'
                              : 'practice'}{' '}
                          <Icon name="arrow" size={16} />
                        </button>
                        {alternative}
                      </div>
                    </>
                  )}
                </>
              )
            )}
          </div>
        </section>
      )}
      {error}
      {mode === 'focus' && <AdjustToday day={day} now={now} />}
    </main>
  );
}
