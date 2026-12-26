import { compactScore } from '../keyboard/range.ts';
import { findWork, workUrl } from '../recital/programmes.ts';
import { useMemo, useState } from 'react';
import { useProgressStore } from '../store/index.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { artwork, piece, songUrl } from '../song/catalog.ts';
import { useScore } from '../song/editions/useScore.ts';
import {
  archive,
  countBars,
  material,
  selectionName,
  dateLabel,
} from '../portfolio/model.ts';
import { selectionKey } from '../portfolio/focus.ts';
import type { Selection } from '../portfolio/capture.ts';
import { Recordings } from '../musicality/AtPiano.tsx';
import Icon from '../Icon.tsx';
import Passage from '../portfolio/Passage.tsx';
import Workshop from './Workshop.tsx';
import Touch from './Touch.tsx';
import {
  getSelection,
  defaultSelection,
  history,
  memorySchedule,
  trainingUrl,
  recordUrl,
  type Kind,
} from './plan.ts';
import '../musicality/musicality.css';
import './room.css';

type Mode = Kind | 'sound' | 'recital';

function dyad(s: Selection) {
  const { steps } = material(s, 60);
  const keys = [...new Set(steps.slice(0, 24).flatMap((t) => t.keys))];
  for (const chord of [...steps.slice(0, 24).map((c) => c.keys), keys]) {
    for (const a of chord) {
      const b = chord.find(
        (p) =>
          Math.abs(p - a) >= 3 &&
          Math.abs(p - a) <= 8 &&
          Math.min(a, p) >= 48 &&
          Math.max(a, p) <= 89
      );
      if (b) return [Math.min(a, b), Math.max(a, b)];
    }
  }
  return [60, 64];
}
function Expression({
  selection: s,
  take,
  lock,
}: {
  selection: Selection;
  take?: string;
  lock: (v: boolean) => void;
}) {
  const { settings, sessions } = useProgressStore();
  const [task, choose] = useState<'shape' | 'voice'>('shape');
  const match = useMemo(
    () =>
      archive(settings, sessions).find(
        (t) =>
          t.source === 'midi' && t.group === selectionKey(s) && (!take || take === t.id)
      ),
    [settings, sessions, s, take]
  );
  const pair = useMemo(() => dyad(s), [s]);
  return (
    <>
      <section className="pf-panel">
        <div className="pf-row">
          <button aria-pressed={task === 'shape'} onClick={() => choose('shape')}>
            Dynamics
          </button>
          <button aria-pressed={task === 'voice'} onClick={() => choose('voice')}>
            Voicing
          </button>
        </div>
        <h3>{task === 'shape' ? 'Shape one phrase' : 'Let the melody sing'}</h3>
        <p>
          {task === 'shape'
            ? 'Play the passage once. On the second take, grow towards one note, then soften the ending. Compare the peaks.'
            : 'This exercise estimates the balance of two isolated pitches. Use your ears to judge the full phrase.'}
        </p>
        <Recordings
          busy={lock}
          stopModel={() => {}}
          pair={task === 'voice' ? pair : undefined}
        />
      </section>
      <section className="pf-panel">
        <h3>How the notes join</h3>
        {match ? (
          <>
            <small>{dateLabel(match.ts)}</small>
            <Touch current={match} />
          </>
        ) : (
          <p>
            Record this passage on MIDI for key release timing. Pedal feedback appears
            when your keyboard sends sustain messages (CC64).
          </p>
        )}
        <div className="pf-row">
          <a className="action" href={recordUrl(s)}>
            Record a take
          </a>
          {match && <a href={'#/portfolio?take=' + match.id}>Hear your take</a>}
        </div>
      </section>
    </>
  );
}
function Recital({ selection: s }: { selection: Selection }) {
  const [audience, set] = useState(false);
  const { settings, sessions } = useProgressStore();
  const latest = useMemo(
    () =>
      archive(settings, sessions).find((t) => t.recital && t.group === selectionKey(s)),
    [s, settings, sessions]
  );
  return (
    <section className="pf-cover" style={artwork(s.song)}>
      <small className="pf-label">Mock recital · One take</small>
      <h2>Play all the way through</h2>
      <div className="pf-row">
        <button aria-pressed={!audience} onClick={() => set(false)}>
          Solo
        </button>
        <button aria-pressed={audience} onClick={() => set(true)}>
          With a listener
        </button>
      </div>
      <p>
        {audience
          ? 'Invite someone to listen in the room and announce your piece. Ask them to listen for the flow.'
          : 'Take a breath and imagine an audience waiting for the first note.'}{' '}
        If you slip, land on the next beat. No prompts or restarts.
      </p>
      <div className="pf-row">
        <a
          className="action primary"
          href={recordUrl(s, audience ? 'audience' : 'private')}
        >
          Set up recital <Icon name="arrow" size={16} />
        </a>
        {latest && <a href={'#/portfolio?take=' + latest.id}>Hear last recital</a>}
      </div>
      <small>Listen back afterwards and save one thing to try next.</small>
    </section>
  );
}
export default function Room({ query }: { query: URLSearchParams }) {
  const { settings, sessions } = useProgressStore();
  const clock = usePracticeTime();
  const concert = findWork(query.get('programme'));
  const [savedAt, saved] = useState(0);
  const now = Math.max(savedAt, clock);
  const [initial] = useState(() => {
    const selection = getSelection(query, defaultSelection(settings, sessions, now));
    return selection.full && !query.has('edition')
      ? { ...selection, compact: compactScore(settings, selection.compact) }
      : selection;
  });
  const [s, set] = useState<Selection>(initial);
  const [active, lock] = useState(false);
  const log = useMemo(() => history(sessions, now), [sessions, now]);
  const schedule = useMemo(() => memorySchedule(log), [log]);
  const due = schedule.find((t) => t.due <= now && t.selection.song === s.song);
  const [mode, select] = useState<Mode>(() => {
    const v = query.get('mode');
    return v === 'recital' || v === 'recover' || v === 'sound' || v === 'memory'
      ? v
      : !v && due
        ? 'memory'
        : 'repair';
  });
  useScore(s.song, s.full);
  const key = selectionKey(s);
  const title = piece(s.song).title;
  const take =
    key === selectionKey(initial) ? (query.get('take') ?? undefined) : undefined;
  const memory = mode !== 'repair' && mode !== 'sound';
  const request = useMemo(() => {
    const bar = Number(query.get('bar'));
    const step = Number(query.get('step'));
    const linked =
      (take || concert?.id === s.song) &&
      Number.isInteger(bar) &&
      bar >= s.from &&
      bar <= s.to;
    return {
      selection: s,
      kind: mode === 'memory' || mode === 'recover' ? mode : ('repair' as const),
      bar: linked ? bar : s.from,
      step: linked && Number.isInteger(step) && step > 0 ? step : undefined,
      pinned: !!linked && !step,
      take,
    };
  }, [s, query, mode, take, concert]);
  const count = countBars(s.song, s.full);
  const latest = log.find((t) => selectionKey(t.selection) === key && t.kind === mode);
  const recall = schedule.find((t) => selectionKey(t.selection) === key);
  return (
    <section className="pf training">
      {!active && (
        <>
          <div className="pf-row pf-between">
            <a
              href={
                concert
                  ? workUrl(concert)
                  : songUrl(s.song) + (s.full ? '' : '&edition=easy')
              }
              className="text-link"
            >
              <Icon name="previous" size={15} /> {concert ? 'My performance' : title}
            </a>
            <a
              className="text-link"
              href={'#/portfolio?piece=' + s.song + (s.full ? '' : '&edition=easy')}
            >
              Performance portfolio <Icon name="arrow" size={15} />
            </a>
          </div>
          <h1>Performance studio</h1>
          <a className="text-link" href={'#/live?piece=' + s.song}>
            Live performance · Nerves, recovery and playing for an audience →
          </a>
          <details className="train-scope">
            <summary>
              <span>
                {title} · {selectionName(s)}
              </span>
              <strong>Change passage</strong>
            </summary>
            <div className="pf-panel">
              <Passage selection={s} choose={(next) => set(next)} />
            </div>
          </details>
          <div className="train-modes" role="group" aria-label="Choose a focus">
            <button aria-pressed={mode === 'repair'} onClick={() => select('repair')}>
              <Icon name="repeat" size={17} />
              Practice loop
            </button>
            <button aria-pressed={mode === 'sound'} onClick={() => select('sound')}>
              <Icon name="waveform" size={17} />
              Expression
            </button>
            <button
              aria-pressed={memory}
              onClick={() => {
                if (!memory) select('memory');
              }}
            >
              <Icon name="piano" size={17} />
              Memory & performance
            </button>
          </div>
          {memory && (
            <div className="pf-row">
              {(['memory', 'recover', 'recital'] as const).map((v, i) => (
                <button key={v} aria-pressed={mode === v} onClick={() => select(v)}>
                  {['Recall', 'Recovery', 'Mock recital'][i]}
                </button>
              ))}
              {mode === 'recital' &&
                (s.from !== 1 || s.to !== count || s.part !== 'together') && (
                  <button
                    onClick={() => set({ ...s, from: 1, to: count, part: 'together' })}
                  >
                    Whole piece
                  </button>
                )}
            </div>
          )}
        </>
      )}
      {mode === 'sound' ? (
        <Expression key={key} selection={s} take={take} lock={lock} />
      ) : mode === 'recital' ? (
        <Recital selection={s} />
      ) : (
        <Workshop
          key={key + mode}
          request={request}
          active={lock}
          recorded={() => saved(Date.now())}
        />
      )}
      {!active && mode === 'memory' && (
        <div className="pf-row pf-between">
          <small>
            {recall
              ? recall.days +
                ' independent days · ' +
                (recall.due <= now
                  ? 'Due today'
                  : 'Next recall ' + new Date(recall.due).toLocaleDateString())
              : 'Start small. Add a bar once you can play without a hint.'}
          </small>
          {s.from < s.to && (
            <button onClick={() => set({ ...s, to: s.from })}>First bar only</button>
          )}
          {s.to < count && (
            <button onClick={() => set({ ...s, to: s.to + 1 })}>Add a bar</button>
          )}
        </div>
      )}
      {!active && mode === 'recover' && s.from === s.to && count > 1 && (
        <div className="pf-row">
          <button
            onClick={() =>
              set({ ...s, from: Math.max(1, s.from - 1), to: Math.min(count, s.to + 2) })
            }
          >
            Include nearby bars to shuffle
          </button>
        </div>
      )}
      {!active && latest && (
        <small>
          Last MIDI turn · Bar {latest.bar} ·{' '}
          {latest.assisted ? 'Guided' : latest.clean ? 'Independent' : 'Try again'} ·{' '}
          {dateLabel(latest.ts)}
        </small>
      )}
      {!active && !!schedule.length && (
        <details className="pf-panel train-touch">
          <summary>
            Memory reviews · {schedule.filter((r) => r.due <= now).length} due
          </summary>
          {schedule.map((t) => (
            <a
              className="pf-row pf-between"
              key={selectionKey(t.selection)}
              href={trainingUrl(t.selection, 'memory')}
            >
              <span>
                {piece(t.selection.song).title} · {selectionName(t.selection)}
              </span>
              <span>
                {t.due <= now ? 'Review now' : new Date(t.due).toLocaleDateString()}
              </span>
            </a>
          ))}
        </details>
      )}
    </section>
  );
}
