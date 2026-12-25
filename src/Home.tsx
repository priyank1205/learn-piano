import LivePrompt from './live/Prompt.tsx';
import EnsemblePrompt from './ensemble/Prompt.tsx';
import ExpressivePrompt from './expression/Prompt.tsx';
import { dueDate, latestCheck } from './validation/plan.ts';
import './mastery/skills.css';
import { workUrl } from './recital/programmes.ts';
import { nextPerformance } from './recital/plan.ts';
import { freeDay, preferences } from './planner/plan.ts';
import { pickedStage } from './curriculum/entry.ts';
import { usePracticeTime } from './journey/usePracticeTime.ts';
import { useState } from 'react';
import { session } from './audio/index.ts';
import { itemsForNode, planSession } from './drills/index.ts';

import {
  counts,
  dayStart,
  useProgressStore,
  weekStart,
  type SessionRow,
} from './store/index.ts';
import type { NodeProgress } from './schedule/index.ts';
import { practicePlan, skills } from './first/profile.ts';
import { coachedPlan, todayText, tracks } from './daily/coach.ts';
import { count } from './words.ts';

import Icon from './Icon.tsx';
import type { IconName } from './Icon.tsx';
import type { Track } from './tree.ts';
import { stageOf, UPPER } from './lesson/stages.ts';
import { longPlan } from './lesson/today.ts';
import { syllabus } from './curriculum/syllabus.ts';
import PathLink from './curriculum/PathLink.tsx';
import SongLink from './song/SongLink.tsx';
import './home.css';

const TRACKS: Record<Track, { icon: IconName; label: string }> = {
  'keyboard-theory': { icon: 'piano', label: 'Keyboard theory' },
  'physical-rhythm': { icon: 'metronome', label: 'Rhythm & technique' },
  ear: { icon: 'ear', label: 'Ear training' },
};

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });

function PracticeFocus({ nodes }: { nodes: NodeProgress[] }) {
  return (
    <section className="dashboard-card focus-card">
      <div className="section-head">
        <h2>Extra drills</h2>
        <a href="#/free" className="text-link">
          All drills <Icon name="arrow" size={16} />
        </a>
      </div>
      {nodes.map(({ node, track, nodeId }) => {
        const { icon, label } = TRACKS[track];
        const size = itemsForNode(nodeId).length;
        return (
          <a className="focus-row" key={nodeId} href={'#/free?deck=' + nodeId}>
            <span className={'track-icon ' + track}>
              <Icon name={icon} size={23} />
            </span>
            <span className="focus-name">
              {node.name}
              <small>{label}</small>
            </span>
            <span className="focus-size">
              {size} {size === 1 ? 'item' : 'items'}
            </span>
            <Icon name="next" size={17} />
          </a>
        );
      })}
      {!nodes.length && (
        <p className="note">Choose a drill to revisit a skill you’ve already learned.</p>
      )}
    </section>
  );
}

function WeekCard({ now, sessions }: { now: number; sessions: readonly SessionRow[] }) {
  const [offset, setOffset] = useState(0);
  const monday = new Date(weekStart(now));
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday);
    date.setDate(date.getDate() + i - 7 * offset);
    const played = sessions.filter(
      (s) => counts(s) && dayStart(s.startTs) === date.getTime()
    );
    return { date, played };
  });
  const played = days.flatMap((day) => day.played);
  const minutes = played.reduce((n, s) => n + s.durationMin, 0);
  const range = shortDate.format(days[0]!.date) + ' – ' + shortDate.format(days[6]!.date);
  return (
    <section className="dashboard-card week-card">
      <div className="section-head">
        <h2 aria-live="polite">{offset === 0 ? 'This week' : range}</h2>
        <div className="week-controls">
          <button
            className="icon-button"
            aria-label="Previous week"
            onClick={() => setOffset(offset + 1)}
          >
            <Icon name="previous" />
          </button>
          <button
            className="icon-button"
            aria-label="Next week"
            disabled={!offset}
            onClick={() => setOffset(offset - 1)}
          >
            <Icon name="next" />
          </button>
        </div>
      </div>
      <ol className="week-calendar" aria-label={range}>
        {days.map(({ date, played }) => {
          const today = date.getTime() === dayStart(now);
          const label = dateFormat.format(date) + ', ' + count(played.length, 'session');
          return (
            <li
              key={date.getTime()}
              title={label}
              aria-label={label}
              aria-current={today ? 'date' : undefined}
              className={played.length ? 'played' : ''}
            >
              {weekday.format(date)}
              <span>{date.getDate()}</span>
            </li>
          );
        })}
      </ol>
      <div className="week-stats">
        <div>
          <strong>{played.length}</strong> {played.length === 1 ? 'session' : 'sessions'}
        </div>
        <div>
          <strong>{minutes > 0 && minutes < 0.5 ? '<1' : Math.round(minutes)}</strong> min
        </div>
        <a href="#/journey" className="text-link">
          View journey <Icon name="arrow" size={16} />
        </a>
      </div>
    </section>
  );
}

export default function Home() {
  const s = useProgressStore();
  const now = usePracticeTime();
  const { progress } = planSession(now);
  const available = [...progress.values()].filter((p) => p.drillable && p.measurable);
  const intro = s.settings.firstSession;
  // Set pieces need longer than ten minutes, unless the pianist says otherwise.
  const picked = intro?.profile ? 0 : pickedStage(s.settings);
  const stage = stageOf(s.settings, s.sessions, now);
  const upper = stage >= UPPER;
  const lastCheck = latestCheck(s.settings.validation, now);
  const concert = nextPerformance(s.settings, s.sessions, now, stage);
  const minutes = upper ? preferences(s.settings.planner, UPPER).minutes : 10;
  const plan = coachedPlan(
    s.settings,
    s.recentReps,
    s.sessions,
    now,
    10,
    undefined,
    minutes > 10
  );
  const later =
    minutes > 10
      ? longPlan(s.sessions, now, syllabus[stage]!.id, minutes - 10, s.pieces, s.settings)
      : [];
  const free =
    freeDay(s.settings.planner, now) &&
    !s.sessions.some((r) => counts(r) && dayStart(r.startTs) === dayStart(now));
  const welcome =
    (free ? 'A free day in your plan. Play if you feel like it. ' : '') +
    todayText(plan) +
    (later.length
      ? ' After that, ' + later.map((p) => p.pick.title).join(', then ') + '.'
      : '');
  const blocks = practicePlan(intro?.profile, s.recentReps);
  const firstPlan = intro?.profile && !s.sessions.some(counts) ? blocks : null;
  const focus = firstPlan
    ? firstPlan.map((b) => progress.get(b.nodeId)!).filter(Boolean)
    : available.filter((p) => p.lifecycle === 'learning');
  const resume = intro?.draft && intro.draft.stage !== 'connect';
  // Once there is something to mark, make sure it is marked fairly.
  const unchecked = !resume && !s.settings.keyboard && s.sessions.some(counts);

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-content">
          <div className="date-line">
            <Icon name="moon" size={17} />
            {dateFormat.format(now)}
          </div>
          <h1>Tonight’s practice</h1>
          {s.status === 'error' ? (
            <p role="alert">Couldn’t load your progress. {s.error}</p>
          ) : (
            <div className="plan-meta">
              <span>
                <Icon name="clock" />
                {minutes} min
              </span>
              <span>
                <Icon name="sparkle" />
                {skills[plan.focus]}
                {plan.tune
                  ? plan.tune.stagePiece
                    ? ' + ' + plan.tune.title
                    : plan.tune.section
                      ? ' + a set piece'
                      : ' + a tune'
                  : plan.pick
                    ? ' + ' + tracks[plan.pick.track].name
                    : ''}
                {later.length > 0 && !plan.tune && ' + set pieces'}
              </span>
            </div>
          )}
          {welcome && <p>{welcome}</p>}
          <div className="hero-actions">
            <a
              className="action primary"
              href={'#/daily?start' + (upper ? '&minutes=' + minutes : '')}
              onClick={() => void session.start()}
            >
              <Icon name="piano" />
              Start practising
            </a>
            <a
              className="action secondary"
              href="#/daily?minutes=3&start"
              onClick={() => void session.start()}
            >
              <Icon name="clock" size={16} />3 min
            </a>
            <a href="#/daily" className="text-link">
              Adjust today’s plan <Icon name="sliders" size={16} />
            </a>
          </div>
        </div>
      </section>
      {lastCheck && now >= dueDate(lastCheck.ts) && !resume && (
        <a className="fit-link" href="#/journey?progress">
          <Icon name="progress" size={20} />
          <span>
            <strong>What stayed with you?</strong>
            <small>Try your weekly check before warming up · 2 min</small>
          </span>
          <Icon name="arrow" size={16} />
        </a>
      )}
      {!resume && (
        <>
          <LivePrompt />
          <ExpressivePrompt />
          <EnsemblePrompt />
        </>
      )}
      {concert && (
        <a className="fit-link" href={workUrl(concert.w)}>
          <Icon name="song" size={20} />
          <span>
            <strong>
              {concert.w.title} · {concert.status}
            </strong>
            <small>
              Stage {concert.index + 1} performance · {Math.min(2, concert.days)} of 2
              days
            </small>
          </span>
          <Icon name="arrow" size={16} />
        </a>
      )}
      <a
        className="first-link"
        href={
          unchecked
            ? '#/check'
            : picked
              ? '#/path?choose'
              : resume || !intro?.profile
                ? '#/first'
                : firstPlan
                  ? '#/fingerprint'
                  : '#/plan'
        }
      >
        <Icon name="sparkle" />
        {unchecked
          ? 'Check your keyboard so your timing is marked fairly · 1 min'
          : picked
            ? 'You started at stage ' + (picked + 1) + ' · Change it'
            : resume
              ? 'Resume first session'
              : firstPlan
                ? 'Your musical fingerprint'
                : intro?.profile
                  ? 'Your 10-minute practice plan'
                  : 'Find your starting point · 5 min'}{' '}
        <Icon name="arrow" size={17} />
      </a>
      <PathLink />
      <div className="dashboard">
        <PracticeFocus
          nodes={
            focus.length
              ? focus
              : available.filter((p) => p.lifecycle === 'complete').slice(0, 3)
          }
        />
        <WeekCard sessions={s.sessions} now={now} />
      </div>
      <SongLink recommendation={plan.place?.song} />
      {s.backupOverdue() && (
        <a className="text-link" href="#/journey">
          Back up your practice history <Icon name="arrow" />
        </a>
      )}
    </div>
  );
}
