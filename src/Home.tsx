import { sizeOf } from './keyboard/range.ts';
import { planDay } from './daily/schedule.ts';
import { startToday } from './daily/start.ts';
import './mastery/skills.css';
import { pickedStage } from './curriculum/entry.ts';
import { usePracticeTime } from './journey/usePracticeTime.ts';
import { useState } from 'react';
import { itemsForNode, planSession } from './drills/index.ts';

import {
  counts,
  dayStart,
  useProgressStore,
  weekStart,
  type SessionRow,
} from './store/index.ts';
import type { NodeProgress } from './schedule/index.ts';
import { practicePlan } from './first/profile.ts';
import { opening } from './daily/steps.ts';
import { count } from './words.ts';

import Icon from './Icon.tsx';
import type { IconName } from './Icon.tsx';
import type { Track } from './tree.ts';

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
              {played.length ? (
                <a
                  href={'#/journey?history&day=' + date.getTime()}
                  aria-label={'Practice history for ' + label}
                >
                  <span>{date.getDate()}</span>
                </a>
              ) : (
                <span>{date.getDate()}</span>
              )}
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
  const day = planDay({
    settings: s.settings,
    rows: s.sessions,
    reps: s.recentReps,
    now,
  });
  const { coach: plan, total: minutes, mode, bookmark } = day;
  const continuing = mode === 'resume' || !!bookmark;
  const fresh = (mode === 'focus' || mode === 'timed') && !continuing;
  const today = dayStart(now);
  const played = new Set(
    s.sessions
      .filter((r) => counts(r) && r.startTs >= weekStart(now) && r.startTs <= now)
      .map((r) => dayStart(r.startTs))
  );
  const free = day.free && !played.has(today) && fresh;
  const cue =
    day.lead?.cue ?? (mode === 'timed' && !bookmark ? opening(plan) : day.detail);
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
      <section className="hero tonight">
        <div className="hero-content">
          <div className="date-line">
            <Icon name={mode === 'done' ? 'check' : 'moon'} size={17} />
            {dateFormat.format(now)}
          </div>
          {s.status === 'error' ? (
            <p role="alert">Couldn’t load your progress. {s.error}</p>
          ) : (
            <>
              <h1>{day.title}</h1>
              {(fresh || continuing) && (
                <div className="plan-meta">
                  <span>
                    <Icon name={continuing ? 'repeat' : 'clock'} size={16} />
                    {continuing ? 'In progress' : minutes + ' min'}
                    {free
                      ? ' · Free day'
                      : day.lead
                        ? ' · ' + day.lead.label
                        : plan.gentle
                          ? ' · Welcome back'
                          : ''}
                  </span>
                </div>
              )}
              <p>
                {free ? 'Play if you feel like it. ' : ''}
                {cue}
              </p>
              <div className="hero-actions">
                <a
                  className="action primary"
                  href="#/daily?start"
                  onClick={() => startToday()}
                >
                  <Icon name={fresh ? 'piano' : 'arrow'} />
                  {day.action}
                </a>
                {fresh && minutes !== 3 && (
                  <a
                    className="quick-try"
                    href="#/daily?minutes=3&start"
                    onClick={() => startToday(3)}
                  >
                    Just 3 minutes
                  </a>
                )}
                {(fresh || continuing) && (
                  <a className="quick-try" href="#/daily">
                    {mode === 'resume'
                      ? 'Reflect & finish'
                      : bookmark
                        ? 'Finish or change plan'
                        : 'Adjust today'}{' '}
                    <Icon name="sliders" size={15} />
                  </a>
                )}
              </div>
            </>
          )}
        </div>
      </section>
      <details className="home-drawer">
        <summary>
          <span>
            This week{' '}
            <small>
              {played.size
                ? count(played.size, 'day') + ' played'
                : mode === 'done'
                  ? 'Reflection saved'
                  : mode === 'rest'
                    ? 'Rest day'
                    : 'Start when you’re ready'}
            </small>
          </span>
          <span className="week-dots" aria-hidden="true">
            {Array.from({ length: 7 }, (_, i) => {
              const at = new Date(weekStart(now));
              at.setDate(at.getDate() + i);
              return (
                <i
                  key={i}
                  className={
                    played.has(at.getTime())
                      ? 'played'
                      : at.getTime() === today
                        ? 'today'
                        : ''
                  }
                />
              );
            })}
          </span>
        </summary>
        <WeekCard sessions={s.sessions} now={now} />
      </details>
      <details className="home-drawer">
        <summary>
          Explore your learning path <small>Pieces, drills &amp; piano setup</small>
        </summary>
        <div className="home-extra">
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
          <a className="text-link" href="#/piano">
            My piano · {sizeOf(s.settings)} keys ·{' '}
            {sizeOf(s.settings) === 61 ? 'Switch to 88 keys' : 'Check changed bars'}{' '}
            <Icon name="arrow" size={16} />
          </a>

          <PracticeFocus
            nodes={
              focus.length
                ? focus
                : available.filter((p) => p.lifecycle === 'complete').slice(0, 3)
            }
          />

          <SongLink recommendation={plan.place?.song} />
        </div>
      </details>
      {s.backupOverdue() && (
        <a className="text-link" href="#/journey">
          Back up your practice history <Icon name="arrow" />
        </a>
      )}
    </div>
  );
}
