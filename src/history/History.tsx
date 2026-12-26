import { useMemo, useState } from 'react';
import Icon from '../Icon.tsx';
import {
  dayStart,
  daysBetween,
  store,
  useProgressStore,
  type RepRow,
} from '../store/index.ts';
import { itemById } from '../drills/registry.ts';
import { nodeName } from '../tree.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { planDay, type DayPlan } from '../daily/schedule.ts';
import { opening } from '../daily/steps.ts';
import { startToday } from '../daily/start.ts';
import TakePlayer from '../daily/TakePlayer.tsx';
import { afterDays, progression } from '../mastery/progression.ts';
import { Evidence } from '../mastery/Checkpoint.tsx';
import { skillUrl, subjects } from '../mastery/skills.ts';
import { bookPlan } from '../book/progress.ts';
import { setPlan } from '../lesson/progress.ts';
import { historyLog } from './log.ts';
import {
  areas,
  duration,
  filterLog,
  evidence,
  inPeriod,
  parts,
  pct,
  portfolio,
  totals,
  type Area,
  type Filter,
  type Item,
  type Period,
  type Visit,
} from './model.ts';
import './history.css';

const fmt = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'narrow' });
const date = (ts: number) => fmt.format(ts);
function when(ts: number, now: number) {
  const age = daysBetween(ts, now);
  return age === 0 ? 'Today' : age === 1 ? 'Yesterday' : date(ts);
}
function Next({ day, tomorrow }: { day: DayPlan; tomorrow?: DayPlan }) {
  const focus = tomorrow ?? day;
  const cue =
    focus.lead?.cue ??
    (focus.mode === 'timed' && !focus.bookmark ? opening(focus.coach) : focus.detail);
  return (
    <section className="panel log-next">
      <div className="date-line">
        <Icon name="sparkle" size={16} />
        {tomorrow ? 'Tomorrow’s focus' : day.mode === 'rest' ? 'Today' : 'Your next step'}
      </div>
      <h2>{focus.title}</h2>
      <p>{cue}</p>
      <a className="action primary" href="#/daily?start" onClick={() => startToday()}>
        {day.action} <Icon name="arrow" size={16} />
      </a>
    </section>
  );
}

function Overview({
  visits,
  period,
  now,
  change,
  selected,
  choose,
}: {
  visits: Visit[];
  period: Period;
  now: number;
  change: (p: Period) => void;
  selected?: number;
  choose: (ts?: number) => void;
}) {
  const shown = inPeriod(visits, now, period);
  const stats = totals(shown);
  const prior = totals(inPeriod(visits, now, period, true));
  const first = visits.findLast((v) => v.minutes !== undefined);
  const days = Array.from({ length: 7 }, (_, i) => afterDays(now, i - 6));
  const played = days.map((d) => visits.filter((v) => dayStart(v.ts) === d));
  const max = Math.max(1, ...played.map((list) => totals(list).minutes));
  return (
    <section className="panel log-overview">
      <div className="section-head">
        <span className="eyebrow">Saved sessions</span>
        <div className="log-segment" aria-label="Date range" role="group">
          {([7, 30, 'all'] as const).map((p) => (
            <button key={p} aria-pressed={p === period} onClick={() => change(p)}>
              {p === 'all' ? 'All time' : p + ' days'}
            </button>
          ))}
        </div>
      </div>
      <div className="log-numbers">
        <span>
          <strong>{stats.days}</strong> {stats.days === 1 ? 'day' : 'days'} played
        </span>
        <span>
          <strong>{stats.sessions}</strong>{' '}
          {stats.sessions === 1 ? 'session' : 'sessions'}
        </span>
        <span>
          <strong>{duration(stats.minutes)}</strong> recorded
        </span>
      </div>
      <p>
        {period !== 'all' && prior.sessions
          ? 'Previous ' +
            period +
            ' days · ' +
            prior.days +
            (prior.days === 1 ? ' day' : ' days') +
            ' played · ' +
            duration(prior.minutes)
          : first
            ? 'First session · ' + date(first.ts)
            : 'Time appears after your first saved session.'}
      </p>
      <div className="log-days" role="group" aria-label="Open a day from the past week">
        {days.map((d, i) => {
          const list = played[i]!;
          const m = totals(list).minutes;
          const label = parts(
            date(d),
            m ? duration(m) : list.length ? 'Saved activity' : 'No entries'
          );
          return (
            <button
              key={d}
              aria-label={label}
              title={label}
              disabled={!list.length}
              aria-pressed={selected === d}
              onClick={() => choose(selected === d ? undefined : d)}
            >
              <span
                style={{
                  height: Math.max(list.length ? 6 : 2, Math.round((26 * m) / max)),
                }}
              />
              {weekday.format(d)} {new Date(d).getDate()}
            </button>
          );
        })}
      </div>
    </section>
  );
}

type Proof = ReturnType<typeof evidence>;
function Answers({ sessionId }: { sessionId: string }) {
  const [rows, setRows] = useState<RepRow[]>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function load() {
    setBusy(true);
    try {
      setRows(await store.sessionReps(sessionId));
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  if (!rows)
    return (
      <button disabled={busy} onClick={() => void load()}>
        {busy
          ? 'Opening…'
          : failed
            ? 'Couldn’t load answers · Retry'
            : 'Show drill answers'}
      </button>
    );
  if (!rows.length) return <p>Only the session total is available.</p>;
  return (
    <ol className="log-answers">
      {rows.map((r) => (
        <li key={r.id}>
          {itemById(r.itemId)?.label ?? (r.nodeIds.map(nodeName).join(' · ') || 'Drill')}
          <small>
            {parts(
              r.correct ? 'Correct' : 'Try again',
              r.timingStats
                ? Math.round(r.timingStats.meanAbs) + ' ms average timing error'
                : r.latencyMs !== null
                  ? Math.round(r.latencyMs) + ' ms to respond'
                  : undefined,
              r.inBandShare !== undefined &&
                pct(r.inBandShare) + ' within your legato range'
            )}
          </small>
        </li>
      ))}
    </ol>
  );
}
function Attempt({ item: i, proof, rest }: { item: Item; proof: Proof; rest: boolean }) {
  const first = proof.comparisons.get(i);
  const recovery = proof.recovered.get(i);
  return (
    <div className="log-attempt">
      <div>
        <small>
          {parts(
            areas[i.area],
            i.check === 'pass'
              ? 'Passed check'
              : i.check === 'retry'
                ? 'Needed another try'
                : undefined
          )}
        </small>
        <strong>{i.title}</strong>
        {i.detail && <p>{i.detail}</p>}
        {i.note && <p className="log-quote">{i.note}</p>}
        {i.cue && <p>{i.cue}</p>}
        {recovery && (
          <p className="log-improved">Passed after a retry on {date(recovery.ts)}.</p>
        )}
        {first?.measure && i.measure && (
          <p className="log-compare">
            Notes at {i.measure.bpm} bpm · {pct(first.measure.accuracy)} on{' '}
            {date(first.ts)} → {pct(i.measure.accuracy)} this time
          </p>
        )}
      </div>
      <div className="log-links">
        {i.recording && (
          <a className="text-link" href={portfolio(i.recording)}>
            <Icon name="waveform" size={16} />{' '}
            {i.area === 'notes' ? 'Take & notes' : 'Hear take'}
          </a>
        )}
        {i.href && !rest && (!i.recording || i.href !== portfolio(i.recording)) && (
          <a className="text-link" href={i.href}>
            {i.area === 'notes' ? 'View notes' : 'Open'} <Icon name="arrow" size={14} />
          </a>
        )}
      </div>
      {i.drillSession && <Answers sessionId={i.drillSession} />}
      {!!i.take?.notes.length && (
        <TakePlayer first={i.take} firstLabel={{ title: 'Hear take' }} />
      )}
    </div>
  );
}

function Row({ v, proof, rest }: { v: Visit; proof: Proof; rest: boolean }) {
  const [open, setOpen] = useState(false);
  const item = v.items[0]!;
  const audio = v.items.some((i) => i.recording || i.take?.notes.length);
  const recovered = v.items.some((i) => proof.recovered.has(i));
  const info = [
    ...new Set(v.items.map((i) => (i.title === v.title ? areas[i.area] : i.title))),
  ];
  const summary =
    v.items.length === 1 && item.title === v.title
      ? parts(v.minutes !== undefined && areas[item.area], item.detail || item.note)
      : parts(...info.slice(0, 2), info.length > 2 && '+' + (info.length - 2) + ' more');
  return (
    <article className="log-row">
      <button className="log-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <time dateTime={new Date(v.ts).toISOString()}>{clock.format(v.ts)}</time>
        <span>
          <strong>{v.title}</strong>
          <small>{summary}</small>
        </span>
        <span className="log-badges">
          {recovered ? (
            <span className="log-improved">Passed on retry</span>
          ) : audio ? (
            <Icon name="waveform" size={18} />
          ) : null}
          {v.minutes !== undefined ? duration(v.minutes) : areas[item.area]}
        </span>
        <Icon name="next" size={16} />
      </button>
      {open && (
        <div className="log-body">
          {v.summary && <p>{v.summary}</p>}
          {v.items.map((i, index) => (
            <Attempt key={index} item={i} proof={proof} rest={rest} />
          ))}
        </div>
      )}
    </article>
  );
}

function Growth({
  now,
  filter,
  rest,
  proof,
  period,
}: {
  now: number;
  filter: (area: Area) => void;
  rest: boolean;
  proof: Proof;
  period: Period;
}) {
  const { settings, sessions } = useProgressStore();
  const route = useMemo(
    () => progression(settings, sessions, now),
    [settings, sessions, now]
  );
  const stage = route.focus;
  const check = route.at(stage);
  const tunes = bookPlan(sessions, now).passed;
  const pieces = setPlan(sessions, now).filter((p) => p.passed).length;
  const inRange = (i: Item) => period === 'all' || daysBetween(i.ts, now) < period;
  const milestones = [...proof.firstPass.values()].filter(inRange);
  const latest = milestones.at(-1);
  const recovery = [...proof.recovered.keys()].filter(inRange).at(-1);
  const comparison = [...proof.comparisons].filter(([i]) => inRange(i)).at(-1);
  return (
    <div className="log-growth">
      {(latest || recovery || comparison) && (
        <section className="panel">
          <h2>{period === 'all' ? 'Since you started' : 'Last ' + period + ' days'}</h2>
          {latest && (
            <p>
              <strong>
                {milestones.length} {milestones.length === 1 ? 'new check' : 'new checks'}{' '}
                passed
              </strong>{' '}
              · Most recent · {latest.title} on {date(latest.ts)}
            </p>
          )}
          {recovery && (
            <p>
              <strong>Worked through a slip</strong> · {recovery.title} · Passed on{' '}
              {date(recovery.ts)}
            </p>
          )}
          {comparison && (
            <p>
              <strong>
                {comparison[0].title} at {comparison[0].measure!.bpm} bpm
              </strong>{' '}
              · Correct notes went from {pct(comparison[1].measure!.accuracy)} on{' '}
              {date(comparison[1].ts)} to {pct(comparison[0].measure!.accuracy)} on{' '}
              {date(comparison[0].ts)}.
            </p>
          )}
        </section>
      )}
      <section className="panel">
        <p className="date-line">
          Current progress · Stage {stage.number + 1} of {route.path.stages.length}
        </p>
        <h2>{stage.stage.title}</h2>
        <Evidence check={check} />
        <p>
          Across your path · {route.path.completed.size} studies passed · {tunes} tunes ·{' '}
          {pieces} set pieces
        </p>
        <a className="text-link" href={route.href}>
          {route.ready ? 'Diploma studio' : 'See stage requirements'}{' '}
          <Icon name="arrow" size={15} />
        </a>
      </section>
      <section className="panel">
        <h2>What to work on</h2>
        {check.profile.map((skill) => {
          const { proof: p, key } = skill;
          const next =
            rest || skill.rest
              ? 'Rest your hands today.'
              : !skill.met
                ? skill.practice.title
                : p.ready
                  ? p.phase === 'retain'
                    ? 'Recall without help'
                    : 'Try unfamiliar music'
                  : p.due
                    ? 'Next check · ' + date(p.due)
                    : 'Keep it fresh';
          return (
            <details key={key} className="log-skill">
              <summary>
                <Icon name={subjects[key].icon} size={19} />
                <span>
                  <strong>{subjects[key].title}</strong>
                  <small>{next}</small>
                </span>
                <span>
                  {skill.met
                    ? p.status
                    : skill.done + ' / ' + skill.band.length + ' goals'}
                </span>
                <Icon name="next" size={16} />
              </summary>
              <div>
                <p>{!skill.met ? skill.reason : subjects[key].proof}</p>
                <p>
                  {parts(
                    'Working at stage ' + (skill.workingStage + 1),
                    (p.learned && 'Learned ' + date(p.learned)) || undefined,
                    p.retained && 'Retained ' + date(p.retained.ts),
                    p.verified && p.transferred && 'Applied ' + date(p.transferred.ts)
                  )}
                </p>
                <div className="log-links">
                  <a className="text-link" href={skillUrl(key, stage.number)}>
                    See evidence <Icon name="arrow" size={14} />
                  </a>
                  <button className="text-link" onClick={() => filter(key)}>
                    Show history
                  </button>
                </div>
              </div>
            </details>
          );
        })}
      </section>
      <a className="text-link" href="#/journey?progress">
        Compare weekly checks <Icon name="arrow" size={16} />
      </a>
    </div>
  );
}

const initial: Filter = { area: '', type: 'all', query: '' };
const views = ['Activity', 'Progress', 'Revisit'] as const;
type View = (typeof views)[number];

export default function History({ query }: { query: URLSearchParams }) {
  const { settings, sessions, pieces, recentReps } = useProgressStore();
  const now = usePracticeTime();
  const visits = useMemo(
    () => historyLog(settings, sessions, pieces, now),
    [settings, sessions, pieces, now]
  );
  const proof = useMemo(() => evidence(visits), [visits]);
  const plan = useMemo(() => {
    const args = { settings, rows: sessions, reps: recentReps, now };
    const day = planDay(args);
    return {
      day,
      tomorrow:
        day.mode === 'done' ? planDay({ ...args, now: afterDays(now, 1) }) : undefined,
    };
  }, [settings, sessions, recentReps, now]);
  const [period, setPeriod] = useState<Period>('all');
  const [view, setView] = useState<View>('Activity');
  const [filter, setFilter] = useState<Filter>(() => {
    const day = Number(query.get('day'));
    return day > 0 && day <= now ? { ...initial, day: dayStart(day) } : initial;
  });
  const [limit, setLimit] = useState(12);
  function update(patch: Partial<Filter>) {
    setLimit(12);
    setFilter({ ...filter, ...patch });
  }
  function show(next: View, area: Filter['area'] = '') {
    setView(next);
    setFilter({ ...initial, area });
    setLimit(12);
    if (next === 'Revisit' || area) setPeriod('all');
  }
  const revisit = view === 'Revisit';
  const matched = filterLog(
    inPeriod(visits, now, period),
    revisit ? { ...filter, type: 'revisit' } : filter,
    proof.open
  );
  const shown = matched.slice(0, limit);
  const days = new Map<number, Visit[]>();
  for (const v of shown) {
    const key = dayStart(v.ts);
    const list = days.get(key) ?? [];
    list.push(v);
    days.set(key, list);
  }
  const restricted = !!(
    filter.area ||
    filter.day ||
    filter.query ||
    filter.type !== 'all' ||
    period !== 'all'
  );
  const rest = plan.day.mode === 'rest';
  return (
    <div className="screen log-page">
      <div className="section-head">
        <h1 className="page-title">Practice history</h1>
        <a className="text-link" href="#/journey">
          <Icon name="previous" size={15} /> Journey
        </a>
      </div>
      <div className="log-hero">
        <Overview
          visits={visits}
          period={period}
          now={now}
          selected={filter.day}
          change={(p) => {
            setPeriod(p);
            update({ day: undefined });
          }}
          choose={(day) => {
            show('Activity');
            setFilter({ ...initial, day });
          }}
        />
        <Next {...plan} />
      </div>
      <div className="log-tabs" role="group" aria-label="History view">
        {views.map((v) => (
          <button key={v} aria-pressed={view === v} onClick={() => show(v)}>
            {v}
          </button>
        ))}
      </div>
      {view === 'Progress' ? (
        <Growth
          now={now}
          filter={(key) => show('Activity', key)}
          rest={rest}
          proof={proof}
          period={period}
        />
      ) : (
        <>
          {revisit && (
            <p className="log-info">
              Checks that need another try and notes marked for practice. Passing a check
              clears it here. Follow your coach for when to try again.
            </p>
          )}
          {visits.length > 0 && (
            <div className="log-filters">
              <input
                type="search"
                placeholder="Find a piece, skill or note"
                aria-label="Search practice history"
                value={filter.query}
                onChange={(e) => update({ query: e.target.value })}
              />
              <select
                aria-label="Practice area"
                value={filter.area}
                onChange={(e) => update({ area: e.target.value as Area })}
              >
                <option value="">All areas</option>
                {Object.entries(areas).map(([key, label]) => (
                  <option value={key} key={key}>
                    {label}
                  </option>
                ))}
              </select>
              {!revisit && (
                <select
                  aria-label="Show results"
                  value={filter.type}
                  onChange={(e) => update({ type: e.target.value as Filter['type'] })}
                >
                  <option value="all">All activity</option>
                  <option value="listen">With recordings</option>
                  <option value="passed">Passed checks</option>
                </select>
              )}
              <select
                value={filter.day ?? ''}
                aria-label="Practice date"
                onChange={(e) => update({ day: Number(e.target.value) || undefined })}
              >
                <option value="">All dates</option>
                {[
                  ...new Set(inPeriod(visits, now, period).map((v) => dayStart(v.ts))),
                ].map((ts) => (
                  <option key={ts} value={ts}>
                    {date(ts)}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="log-results">
            <span role="status">
              {matched.length} {matched.length === 1 ? 'entry' : 'entries'}
              {filter.day ? ' · ' + date(filter.day) : ''}
            </span>
            {restricted && (
              <button
                className="text-link"
                onClick={() => {
                  setPeriod('all');
                  update({ ...initial, day: undefined });
                }}
              >
                Clear filters
              </button>
            )}
          </div>
          {days.size === 0 && (
            <section className="panel log-empty">
              <h2>
                {restricted
                  ? 'No matches'
                  : revisit
                    ? 'No open retries'
                    : 'Your first session will appear here'}
              </h2>
              <p>
                {restricted
                  ? 'Try a shorter search or clear the filters.'
                  : revisit
                    ? 'Open Progress to see your next skill goals.'
                    : 'Choose Practise above. Saved sessions, takes and notes will appear here automatically.'}
              </p>
            </section>
          )}
          {Array.from(days, ([day, list]) => (
            <section key={day} className="log-day">
              <h2>{when(day, now)}</h2>
              {list.map((v) => (
                <Row key={v.id} v={v} proof={proof} rest={rest} />
              ))}
            </section>
          ))}
          {matched.length > limit && (
            <button className="log-more" onClick={() => setLimit(limit + 12)}>
              Show earlier entries
            </button>
          )}
        </>
      )}
      <details className="log-help">
        <summary>What gets counted?</summary>
        <p>
          Session totals cover the selected period. Each session counts once on the day it
          began. A session can include several activities. Separate notes, checks and
          sketches stay visible without adding time. Search filters the list below the
          totals.
        </p>
        <p>
          This history uses records saved in this browser, including imported backups.
          Unsaved previews and older details the app no longer holds can’t be shown. A
          passed check describes one attempt. Progress shows what you’ve retained and
          applied.
        </p>
      </details>
    </div>
  );
}
