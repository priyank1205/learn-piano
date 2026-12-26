import { stageOf } from '../lesson/stages.ts';
import { useMemo, useState } from 'react';
import { startToday } from '../daily/start.ts';
import Icon from '../Icon.tsx';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { store, useProgressStore } from '../store/index.ts';
import {
  emphases,
  lengths,
  monthPlan,
  preferences,
  weekPlan,
  yearPlan,
  type Block,
  type Day,
  type Emphasis,
  type MonthPlan,
  type PlannerState,
  type YearPlan,
} from './plan.ts';
import '../reading/reading.css';
import './planner.css';

const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long' });
const short = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const month = new Intl.DateTimeFormat('en-GB', { month: 'long' });
const monthYear = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' });
const names = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const Item = ({ block }: { block: Block }) => (
  <a href={block.href}>
    {block.title}
    <small>{block.detail}</small>
  </a>
);

function DayRow({ day }: { day: Day }) {
  const minutes = Math.round(day.minutes);
  return (
    <li data-state={day.state} aria-current={day.state === 'today' ? 'date' : undefined}>
      <span className="pl-date">
        {weekday.format(day.ts)}
        <small>{short.format(day.ts)}</small>
      </span>
      <div className="pl-work">
        {day.state === 'played' ? (
          <span>
            <Icon name="check" size={16} /> {day.done.join(' · ') || 'Played'}
          </span>
        ) : day.focus ? (
          <>
            <Item block={day.focus} />
            {day.extras.map((b) => (
              <Item key={b.title} block={b} />
            ))}
          </>
        ) : (
          <span className="pl-free">
            {day.state === 'today' ? 'A free day. Play if you feel like it.' : 'Free'}
          </span>
        )}
      </div>
      {day.state === 'today' ? (
        <a className="action primary" href="#/daily?start" onClick={() => startToday()}>
          {day.action ?? 'Practise'} <Icon name="arrow" size={16} />
        </a>
      ) : (
        <small>{day.state === 'played' && (minutes < 1 ? '<1' : minutes) + ' min'}</small>
      )}
    </li>
  );
}

function Setup({ stage }: { stage: number }) {
  const { settings } = useProgressStore();
  const want = preferences(settings.planner, stage);
  const [error, fail] = useState('');
  const save = (patch: PlannerState) =>
    store.writeSettings({ planner: { ...settings.planner, ...patch } }).then(
      () => fail(''),
      () => fail('Couldn’t save that. Try again.')
    );
  const toggle = (day: number) => {
    const days = want.days.includes(day)
      ? want.days.filter((d) => d !== day)
      : [...want.days, day];
    if (days.length) void save({ days });
  };
  return (
    <details className="read-tools">
      <summary>Change your plan</summary>
      <div className="pl-setup">
        <fieldset>
          <legend>Days you’d like to play</legend>
          {names.map((name, i) => (
            <button
              key={name}
              aria-pressed={want.days.includes(i)}
              onClick={() => toggle(i)}
            >
              {name}
            </button>
          ))}
        </fieldset>
        <fieldset>
          <legend>Time on those days</legend>
          {lengths.map((n) => (
            <button
              key={n}
              aria-pressed={want.minutes === n}
              onClick={() => void save({ minutes: n })}
            >
              {n} min
            </button>
          ))}
        </fieldset>
        <label>
          Give more time to
          <select
            value={want.emphasis}
            onChange={(e) => void save({ emphasis: e.target.value as Emphasis })}
          >
            {Object.entries(emphases).map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <p role="status">
          {error ||
            'Choose your usual time. The coach can use it for a single rehearsal or a daily session with extra work.'}
        </p>
      </div>
    </details>
  );
}

function Month({ plan }: { plan: MonthPlan }) {
  return (
    <section>
      <h2>{month.format(plan.start)}</h2>
      <p>
        {plan.pace.personal
          ? 'Set from your own pace over the last eight weeks.'
          : 'A starting guess. It will follow your own pace after a few sessions.'}{' '}
        Goals get smaller when there’s less time.
      </p>
      <div className="pl-goals">
        {plan.goals.map((g) => (
          <a key={g.title} href={g.href} data-done={g.done >= g.target}>
            <span>
              {g.title}
              <small>
                {g.done >= g.target ? (
                  <>
                    <Icon name="check" size={14} /> Done
                  </>
                ) : (
                  g.done + ' / ' + g.target
                )}
              </small>
            </span>
            <progress max={g.target} value={g.done} aria-label={g.title} />
            <small>{g.detail}</small>
          </a>
        ))}
      </div>
    </section>
  );
}

function when(c: YearPlan['chapters'][number], horizon: number) {
  const early = monthYear.format(c.early);
  if (c.late >= horizon) return 'From ' + early;
  const late = monthYear.format(c.late);
  return early === late ? early : early + ' – ' + late;
}
function Year({ plan }: { plan: YearPlan }) {
  const days = Math.max(1, Math.round(plan.pace.perWeek));
  return (
    <section>
      <h2>The next 12 months</h2>
      {plan.finished ? (
        <p>
          {plan.ready ? (
            'You’ve demonstrated mastery across your selected stages.'
          ) : (
            <>
              Your selected lessons are complete.{' '}
              <a className="text-link" href="#/path">
                Review your remaining checks <Icon name="arrow" size={15} />
              </a>
            </>
          )}
        </p>
      ) : (
        <>
          <p>
            Rough dates for finishing each stage’s lessons at about {days} practice{' '}
            {days === 1 ? 'day' : 'days'} a week. They move as you do.
          </p>
          <ol className="pl-year">
            {plan.chapters.map((c, i) => (
              <li key={c.number} aria-current={i === 0 ? 'step' : undefined}>
                <small>{when(c, plan.horizon)}</small>
                <div>
                  <a href={c.href}>
                    Stage {c.number + 1} · {c.title}
                  </a>
                  <p>{c.goal}</p>
                  <span className="pl-steps">
                    {c.piece && (
                      <a className="text-link" href={c.piece.href}>
                        <Icon name="song" size={15} /> {c.piece.title}
                      </a>
                    )}
                    <a
                      className="text-link"
                      href={'#/exam?stage=' + plan.stages[c.number]!}
                    >
                      <Icon name="check" size={15} /> Stage exam
                    </a>
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
      {plan.milestones.length > 0 && (
        <>
          <h3>Concert milestones</h3>
          <p>Each studio counts its own checks. Open one to see the evidence.</p>
          <ol className="pl-year">
            {plan.milestones.map((m) => (
              <li key={m.title}>
                <small>
                  {m.count} / {m.total}
                </small>
                <div>
                  <a href={m.href}>{m.title}</a>
                  <p>{m.next}</p>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
      {plan.later > 0 && (
        <p>
          {plan.later} more {plan.later === 1 ? 'stage' : 'stages'} after that.
        </p>
      )}
      {!plan.finished && (
        <p>
          Stages 6 to 9 usually take around {plan.upper.hours.toLocaleString('en')} hours.
          That is {plan.upper.time} at {plan.upper.minutes} minutes on your practice days,
          or {plan.upper.hour} at an hour, six days a week. The figure comes from the
          study time a UK exam board publishes for its grades.
        </p>
      )}
      <p>
        After Level 10, schedule a concert work and review it with a listener.{' '}
        <a className="text-link" href="#/diploma">
          Diploma studio <Icon name="arrow" size={15} />
        </a>
      </p>
      {plan.song && (
        <p>
          {plan.song.ahead
            ? plan.song.title +
              ' fits around stage ' +
              plan.song.stage +
              ', ' +
              plan.song.name +
              '. The pieces above lead there. You can start it bar by bar now.'
            : plan.song.title + ' is within reach at your stage.'}{' '}
          <a className="text-link" href={plan.song.href}>
            Open it <Icon name="arrow" size={15} />
          </a>
        </p>
      )}
    </section>
  );
}

export default function Planner() {
  const s = useProgressStore();
  const now = usePracticeTime();
  const input = useMemo(
    () => ({ settings: s.settings, reps: s.recentReps, rows: s.sessions, now }),
    [s.settings, s.recentReps, s.sessions, now]
  );
  const week = useMemo(() => weekPlan(input), [input]);
  const goals = useMemo(() => monthPlan(input), [input]);
  const year = useMemo(() => yearPlan(input), [input]);
  const minutes = Math.round(week.minutes);
  return (
    <section className="reading planner">
      <div className="read-top">
        <span>{year.level}</span>
        <a href="#/roadmap" className="text-link">
          Roadmap <Icon name="arrow" size={15} />
        </a>
      </div>
      <h1>Your plan</h1>
      <section>
        <h2>This week</h2>
        <p>
          {week.rest
            ? 'Rest your hands today. Your next session can wait.'
            : week.gentle
              ? 'Welcome back. The first two days are familiar material only.'
              : week.played
                ? week.played +
                  (week.played === 1 ? ' day' : ' days') +
                  ' played · ' +
                  (minutes < 1 ? '<1' : minutes) +
                  ' min'
                : 'The daily coach fine-tunes each day to how you played.'}
        </p>
        <ol className="pl-week">
          {week.days.map((d) => (
            <DayRow key={d.ts} day={d} />
          ))}
        </ol>
        <Setup stage={stageOf(s.settings, s.sessions, now)} />
      </section>
      <Month plan={goals} />
      <Year plan={year} />
      <details className="read-tools">
        <summary>How the plan works</summary>
        <p>
          The week suggests a focus for each day you picked. If you skip one, nothing
          carries over. Month goals count from where the month began. The year adds up the
          steps left in each stage and divides them by your pace.
        </p>
        <p>
          Dates describe the steps in this app. They can’t predict how your playing will
          sound, so check in with a teacher along the way.
        </p>
      </details>
    </section>
  );
}
