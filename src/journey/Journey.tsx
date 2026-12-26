import { useState } from 'react';
import { usePracticeTime } from './usePracticeTime.ts';
import Icon, { type IconName } from '../Icon.tsx';
import TakePlayer from '../daily/TakePlayer.tsx';
import { demonstration, takeaway, type Focus } from '../daily/music.ts';
import { skills } from '../first/profile.ts';
import { opening } from '../daily/steps.ts';
import { startToday } from '../daily/start.ts';
import { planDay, type DayPlan } from '../daily/schedule.ts';
import { dayStart, useProgressStore } from '../store/index.ts';
import type { NodeProgress } from '../schedule/mastery.ts';
import { pieceFor, recordings, sequence, type Recording } from './plan.ts';
import {
  milestone,
  dateLabel,
  phraseGroups,
  phraseId,
  references,
  skillMap,
  weekStory,
} from './insights.ts';
import { tracks, outcomeText, type CoachPlan } from '../daily/coach.ts';
import PathLink from '../curriculum/PathLink.tsx';
import SongLink from '../song/SongLink.tsx';
import './journey.css';

function Week({ rows, now }: { rows: Recording[]; now: number }) {
  const s = useProgressStore();
  const week = s.adherence(now).thisWeek;
  const story = weekStory(rows, s.sessions, now);
  const sessions = week?.sessions ?? 0;
  const minutes = week?.minutes ?? 0;
  const days = week?.days ?? 0;
  return (
    <section className="panel journey-story">
      <div className="date-line">
        <Icon name="sparkle" size={16} />
        This week
      </div>
      <h2>{story.headline}</h2>
      <p>{story.detail}</p>
      <div className="week-numbers">
        <span>
          <strong>{sessions}</strong> {sessions === 1 ? 'session' : 'sessions'}
        </span>
        <span>
          <strong>{days}</strong> {days === 1 ? 'day' : 'days'} played
        </span>
        <span>
          <strong>{minutes > 0 && minutes < 0.5 ? '<1' : Math.round(minutes)}</strong> min
        </span>
      </div>
    </section>
  );
}

function NextPractice({ day }: { day: DayPlan }) {
  const play = day.mode === 'timed' || day.mode === 'focus';
  return (
    <section className="panel journey-next">
      <div className="date-line">
        <Icon name="moon" size={16} />
        Daily coach
        {day.bookmark || day.mode === 'resume'
          ? ' · In progress'
          : play && ' · ' + day.total + ' min'}
      </div>
      <h2>{day.title}</h2>
      <p>
        {day.lead?.cue ??
          (day.mode === 'timed' && !day.bookmark ? opening(day.coach) : day.detail)}
      </p>
      <div className="journey-cta">
        <a href="#/daily?start" onClick={() => startToday()} className="primary action">
          {day.action} <Icon name="arrow" size={16} />
        </a>
        {(play || day.mode === 'resume') && (
          <a href="#/daily" className="text-link">
            {day.mode === 'resume' ? 'Reflect & finish' : 'Adjust today'}
          </a>
        )}
      </div>
    </section>
  );
}

function Archive({
  rows,
  plan,
  now,
}: {
  rows: Recording[];
  plan: CoachPlan;
  now: number;
}) {
  const { sessions } = useProgressStore();
  const groups = phraseGroups(rows);
  const [selected, select] = useState('');
  const [comparison, compare] = useState('');
  const group = groups.find((g) => phraseId(g[0]!) === selected) ?? groups[0];
  const last = group?.at(-1);
  if (!last || !group) {
    const piece = pieceFor(plan.focus, plan.alternate, plan.etude?.id);
    return (
      <section className="panel archive archive-start">
        <div>
          <h2>Hear your progress</h2>
          <p>Play this phrase in Focus and Play again to compare your takes.</p>
        </div>
        <div className="example-phrase">
          <span>{sequence(piece.cues)}</span>
          <TakePlayer
            example={{
              label: 'Hear the phrase',
              notes: demonstration(piece.cues, plan.etude?.pace ?? 72),
            }}
          />
        </div>
      </section>
    );
  }
  const piece = pieceFor(last.skill, last.alternate, last.etude);
  const options = references(group, now);
  const before = options.find((o) => o.id === comparison) ?? options[0];
  const when = dayStart(last.ts) === dayStart(now) ? 'Today' : dateLabel(last.ts);
  const example = milestone(group);
  const work = sessions.find((s) => s.id === last.id)?.daily?.coach;
  return (
    <section className="panel archive">
      <div className="section-head">
        <h2>Hear your progress</h2>
        {groups.length > 1 && (
          <select
            aria-label="Choose a phrase"
            value={phraseId(last)}
            onChange={(e) => {
              select(e.target.value);
              compare('');
            }}
          >
            {groups.map((g) => {
              const row = g[0]!;
              return (
                <option key={phraseId(row)} value={phraseId(row)}>
                  {pieceFor(row.skill, row.alternate, row.etude).title}
                </option>
              );
            })}
          </select>
        )}
      </div>
      <div className="archive-body">
        <div className="archive-caption">
          <div className="eyebrow">{skills[last.skill]}</div>
          <h3>{sequence(piece.cues)}</h3>
          <p>
            {before
              ? takeaway(
                  before.take,
                  last.final,
                  true,
                  last.skill,
                  last.etude ? piece.cues : undefined
                )
              : 'Your first recording is here. Return to this phrase to compare two takes.'}
          </p>
          {work?.lesson && work.outcome && (
            <p>
              {tracks[work.lesson.track].name} · {work.lesson.title} ·{' '}
              {outcomeText[work.outcome]}
            </p>
          )}
          {options.length > 1 && (
            <label className="compare-choice">
              Compare with
              <select value={before?.id} onChange={(e) => compare(e.target.value)}>
                {options.map((o) => (
                  <option value={o.id} key={o.id}>
                    {o.label} · {dateLabel(o.ts)}
                    {o.label === 'Earlier session'
                      ? ' · ' +
                        new Date(o.ts).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : ''}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <TakePlayer
          key={last.id + (before?.id ?? '')}
          first={before?.take}
          latest={last.final}
          firstLabel={before && { title: before.label, date: dateLabel(before.ts) }}
          latestLabel={{ title: before ? 'Latest take' : 'First take', date: when }}
          example={
            work?.variation
              ? { label: 'Hear your variation', notes: work.variation.notes }
              : (example ?? undefined)
          }
        />
      </div>
      {example && !work?.variation && (
        <div className="milestone">
          <Icon name="sparkle" size={17} />
          <span>
            <strong>{example.heading}</strong> {example.detail}
          </span>
        </div>
      )}
    </section>
  );
}

const icons: Record<Focus, IconName> = {
  keys: 'piano',
  chords: 'piano',
  inversions: 'repeat',
  rhythm: 'metronome',
  touch: 'waveform',
  ear: 'ear',
};
type Progress = ReadonlyMap<string, NodeProgress>;
function MapView({
  rows,
  plan,
  progress,
}: {
  rows: Recording[];
  plan: CoachPlan;
  progress: Progress;
}) {
  const s = useProgressStore();
  const entries = skillMap(
    s.settings.firstSession?.profile,
    s.recentReps,
    rows,
    progress,
    plan.focus
  );
  const [selected, setSelected] = useState<Focus | null>(null);
  const current = entries.find((e) => e.skill === selected) ?? entries[0]!;
  const { skill, node, latest } = current;
  const active = skill === plan.focus;
  const piece = pieceFor(
    skill,
    active ? plan.alternate : !!latest?.alternate,
    active ? plan.etude?.id : latest?.etude
  );
  const prerequisite = node.blockedBy
    .map((id) => progress.get(id))
    .find((p) => p?.drillable && p.lifecycle !== 'locked');
  const target = node.lifecycle === 'locked' ? prerequisite : node;
  return (
    <section className="panel skill-map">
      <div className="section-head">
        <h2>Skill map</h2>
        <a className="text-link" href="#/free">
          All drills <Icon name="arrow" size={15} />
        </a>
      </div>
      <div className="skill-list">
        {entries.map((item) => (
          <button
            key={item.skill}
            aria-pressed={skill === item.skill}
            onClick={() => setSelected(item.skill)}
          >
            <span className={'track-icon ' + item.node.track}>
              <Icon name={icons[item.skill]} size={20} />
            </span>
            <span>
              {item.label}
              <small>
                {item.status}
                {item.skill === plan.focus && item.status !== 'Up next' && ' · Up next'}
              </small>
            </span>
          </button>
        ))}
      </div>
      <div className="skill-tip" aria-live="polite">
        <div>
          <strong>
            {current.label} · {current.evidence}
          </strong>
          <p>{piece.tip}</p>
        </div>
        {active ? (
          <a className="text-link" href="#/daily?start" onClick={() => startToday()}>
            Today’s practice <Icon name="arrow" size={15} />
          </a>
        ) : target ? (
          <a className="text-link" href={'#/free?deck=' + target.nodeId}>
            {target === node ? 'Open drill' : 'Build towards this'}{' '}
            <Icon name="arrow" size={15} />
          </a>
        ) : (
          <a href="#/free" className="text-link">
            Explore drills <Icon name="arrow" size={15} />
          </a>
        )}
      </div>
    </section>
  );
}

export default function Journey({ progress }: { progress: Progress }) {
  const s = useProgressStore();
  const now = usePracticeTime();
  const rows = recordings(s.sessions);
  const day = planDay({
    settings: s.settings,
    reps: s.recentReps,
    rows: s.sessions,
    now,
  });
  const plan = day.coach;
  return (
    <>
      <a className="fit-link" href="#/journey?history">
        <Icon name="clock" size={22} />
        <span>
          <strong>Practice history</strong>
          <small>Find a session, hear a take or see what needs another try.</small>
        </span>
        <Icon name="arrow" size={16} />
      </a>
      <a className="fit-link" href="#/journey?progress">
        <Icon name="progress" size={22} />
        <span>
          <strong>Am I improving?</strong>
          <small>Weekly check · Compare the same passage and try fresh music.</small>
        </span>
        <Icon name="arrow" size={16} />
      </a>
      <div className="journey-overview">
        <Week rows={rows} now={now} />
        <NextPractice day={day} />
      </div>
      <a className="song-link portfolio-link" href="#/portfolio">
        <Icon name="waveform" size={33} />
        <span>
          <strong>Performance portfolio</strong>
          <small>Hear earlier takes and find one thing to practise next.</small>
        </span>
        <span>
          Open portfolio <Icon name="arrow" size={16} />
        </span>
      </a>
      {!!s.settings.teaching?.checks?.length && (
        <a className="fit-link" href="#/teacher">
          <Icon name="sparkle" size={22} />
          <span>
            <strong>Practice notes</strong>
            <small>See what helped and recheck a tricky spot.</small>
          </span>
          <Icon name="arrow" size={16} />
        </a>
      )}
      <PathLink />
      <SongLink recommendation={plan.place?.song} />
      <Archive rows={rows} plan={plan} now={now} />
      <MapView rows={rows} plan={plan} progress={progress} />
    </>
  );
}
