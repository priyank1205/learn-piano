import { Guide } from '../teaching/Classroom.tsx';

import { useState, useMemo, useRef } from 'react';
import { useDailyLesson, useLessonSaving } from '../daily/lesson.ts';
import { store } from '../store/index.ts';
import { useMidiState } from '../midi.ts';
import { useScore } from '../song/editions/useScore.ts';
import { useAudition } from '../song/useAudition.ts';
import { artwork, piece } from '../song/catalog.ts';
import { hands, barLabel } from '../song/course/music.ts';
import { name } from '../song/skills/bar.ts';
import { material } from '../portfolio/model.ts';
import { selectionKey } from '../portfolio/focus.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import Icon from '../Icon.tsx';
import {
  diagnosis,
  history,
  landing,
  makeLoop,
  memorySchedule,
  nextSpeed,
  scores,
  suggestedDigits,
  trainingUrl,
  recordUrl,
  type Request,
  type Loop,
  type RehearsalLog,
} from './plan.ts';
import Round, { type Result } from './Round.tsx';
import '../portfolio/portfolio.css';
import '../first/first.css';
import '../reading/reading.css';
import './room.css';

const titles = {
  repair: 'Practice loop',
  memory: 'From memory',
  recover: 'Recovery starts',
};
function Notes({ loop, selection }: { loop: Loop; selection: Request['selection'] }) {
  const suggestions = {
    right: suggestedDigits(loop, selection, 'right'),
    left: suggestedDigits(loop, selection, 'left'),
  };
  const both = selection.part === 'together';
  return (
    <div className="train-line">
      <div className="train-strip" aria-label="Notes and suggested fingers">
        {loop.steps.map((step, i) => (
          <div key={i} data-pivot={loop.start + i === loop.pivot}>
            <small>{loop.start + i === loop.pivot ? 'Focus' : 'Bar ' + step.bar}</small>
            {(['right', 'left'] as const).map(
              (side) =>
                step[side].length > 0 && (
                  <div key={side}>
                    <strong>
                      {both ? (side === 'right' ? 'R · ' : 'L · ') : ''}
                      {step[side].map((p) => name(p)).join(' + ')}
                    </strong>
                    {suggestions[side] && (
                      <span>{suggestions[side]?.[i]?.join(' · ')}</span>
                    )}
                  </div>
                )
            )}
          </div>
        ))}
      </div>
      <small>
        {(suggestions.left || suggestions.right) &&
          'Suggested fingers · 1 is thumb, 5 is little finger. '}
        {(['right', 'left'] as const).some(
          (side) => loop.steps.some((t) => t[side].length) && !suggestions[side]
        )
          ? 'Move your hand between groups instead of stretching.'
          : 'Choose what feels easy.'}
      </small>
    </div>
  );
}

export default function Workshop({
  request,
  close,
  preview: forced,
  recorded,
  active,
}: {
  active?: (v: boolean) => void;
  request: Request;
  close?: () => void;
  preview?: boolean;
  recorded?: (log: RehearsalLog) => void;
}) {
  const daily = useDailyLesson();
  const { selection: s, kind } = request;
  useScore(s.song, s.full);
  const [snapshot] = useState(() => ({ rows: store.sessions, now: Date.now() }));
  const m = useMemo(() => material(s, 60), [s]);
  const [logs, remember] = useState(() => history(snapshot.rows, snapshot.now));
  const [evidence] = useState(() =>
    diagnosis(scores(snapshot.rows, snapshot.now), s, request.take)
  );
  const [bar, pick] = useState(() =>
    kind === 'recover' && !request.pinned
      ? landing(m.steps, request.bar, Math.random())
      : request.bar
  );
  const [expanded, expand] = useState(false);
  const [pivot, move] = useState<number>();
  const loop = useMemo(
    () =>
      m.steps.length
        ? makeLoop(
            m,
            { ...request, bar, pivot },
            expanded && evidence ? { ...evidence, plateau: false } : evidence,
            expanded ? [] : logs
          )
        : undefined,
    [m, bar, evidence, request, logs, expanded, pivot]
  );
  const [pace, setTempo] = useState<number>();
  const [beat, click] = useState(false);
  const [running, play] = useState<{ screen: boolean; timed: boolean }>();
  const [review, show] = useState<{
    result: Result;
    log: RehearsalLog;
    screen: boolean;
    next: number;
  }>();
  const [resultTime, setResultTime] = useState(0);
  const [pair, streak] = useState(0);
  const [wasPreview, source] = useState<boolean>();
  const [heard, hear] = useState(false);
  const [message, tell] = useState('');
  const [writing, save] = useState(false);
  const [failed, fail] = useState(false);
  const ref = useRef<string | undefined>(undefined);
  const { busy, prepare, stop, listenScore, listening, issue } = useAudition();
  const device = useMidiState();
  const screen = forced ?? !device.connectedInput;
  const timed = !screen && beat && kind === 'repair';
  const bpm = pace ?? loop?.speed ?? 60;
  const recall = memorySchedule(logs).find(
    (t) => selectionKey(s) === selectionKey(t.selection)
  );
  useLessonSaving(writing);
  if (!loop)
    return (
      <section className="pf-panel">
        <h3>This hand is resting.</h3>
        <p>Choose another hand or a longer passage.</p>
        {daily && <button onClick={daily.leave}>Continue daily</button>}
      </section>
    );
  const current = loop;
  const title = piece(s.song).title;
  const barText = barLabel({ from: loop.steps[0]!.bar, to: loop.steps.at(-1)!.bar });
  const target = kind === 'repair' ? 2 : 1;
  async function start() {
    tell('');
    if (await prepare(screen)) {
      active?.(true);
      play({ screen, timed });
      show(undefined);
      window.scrollTo(0, 0);
    }
  }
  async function persist(data: NonNullable<typeof review>) {
    const { log, result } = data;
    const attempt: StudyAttempt = {
      key: 'rehearsal/' + kind + '/' + selectionKey(s),
      ts: Date.now(),
      ms: result.ms,
      mode: log.timed ? 'timed' : log.assisted ? 'guided' : 'independent',
      result: log.assisted ? 'practice' : log.clean ? 'pass' : 'retry',
      bpm: log.tempo,
      rehearsal: log,
    };
    save(true);
    fail(false);
    try {
      ref.current = daily
        ? await daily.write(attempt, result.events, result.origin)
        : await store.saveStudy(attempt, result.events, result.origin, ref.current);
      recorded?.(log);
    } catch {
      fail(true);
    } finally {
      save(false);
    }
  }
  function finish(result: Result) {
    setResultTime(Date.now());
    const log: RehearsalLog = {
      kind,
      selection: s,
      start: current.start,
      length: current.steps.length,
      bar: current.bar,
      target: current.pivot,
      step: current.pivot - m.steps.findIndex((t) => t.bar === current.bar) + 1,
      clean: result.clean,
      assisted: result.assisted || heard,
      tempo: bpm,
      timed: running!.timed,
    };
    const clean = result.clean && (kind === 'repair' || !log.assisted);
    const previous = wasPreview === running!.screen ? pair : 0;
    source(running!.screen);
    const total = clean ? previous + 1 : 0;
    const next = log.timed
      ? nextSpeed(bpm, clean, previous ? [log] : [], current.ceiling)
      : clean
        ? bpm
        : Math.max(24, Math.round(bpm * 0.88));
    const data = { result, log, screen: running!.screen, next };
    active?.(false);
    play(undefined);
    show(data);
    streak(total);
    hear(false);
    if (!data.screen) void persist(data);
    window.scrollTo(0, 0);
  }
  function reset(nextBar?: number) {
    stop();
    if (review && !review.screen && !failed)
      remember((old) => [{ ...review.log, ts: resultTime }, ...old]);
    show(undefined);
    tell('');
    hear(false);
    if (nextBar !== undefined) {
      pick(nextBar);
      streak(0);
    }
  }
  function shift(index?: number) {
    reset();
    setTempo(undefined);
    streak(0);
    expand(false);
    move(index);
  }
  if (running)
    return (
      <Round
        loop={loop}
        bpm={bpm}
        kind={kind}
        timed={running.timed}
        preview={running.screen}
        song={s.song}
        finish={finish}
        leave={(reason) => {
          active?.(false);
          play(undefined);
          tell(reason ?? '');
        }}
      />
    );
  const buttons = daily ? (
    <div className="pf-row pf-between">
      <button disabled={writing} onClick={close}>
        Back to focus
      </button>
      <button disabled={writing} onClick={daily.leave}>
        Continue daily <Icon name="arrow" size={15} />
      </button>
    </div>
  ) : null;
  if (review) {
    const { result, log, next } = review;
    const ready = pair >= target;
    const miss = result.trouble === undefined ? undefined : loop.steps[result.trouble];
    const due = memorySchedule([{ ...log, ts: resultTime }, ...logs]).find(
      (t) => selectionKey(s) === selectionKey(t.selection)
    );
    return (
      <>
        <section className="pf-cover" style={artwork(s.song)}>
          <small className="pf-label">
            {titles[kind]} · {barText}
          </small>
          <h2>
            {ready
              ? kind === 'recover'
                ? 'You found your way back'
                : kind === 'memory'
                  ? 'Recalled without hints'
                  : 'Ready to rejoin'
              : !log.clean
                ? 'Take it slower'
                : kind === 'repair'
                  ? 'One more clean turn'
                  : 'Now try it without help'}
          </h2>
          <p role="status">
            {miss
              ? 'Try ' +
                miss.keys.map((p) => name(p)).join(' + ') +
                ' in bar ' +
                miss.bar +
                ' again. '
              : ''}
            {log.timed
              ? result.hits + ' of ' + loop.steps.length + ' changes on time. '
              : ''}
            {!ready
              ? next < bpm
                ? (log.timed ? 'Click' : 'Example') + ' eased to ' + next + ' bpm.'
                : 'Let your hand settle before starting.'
              : kind === 'memory' && !review.screen && due && !failed
                ? 'Next recall · ' +
                  new Date(due.due).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  }) +
                  '.'
                : kind === 'repair'
                  ? loop.compressed
                    ? 'Next, connect the notes on both sides of the join.'
                    : 'Play the whole passage without stopping at this join.'
                  : 'Keep the pulse going after the restart.'}
          </p>
          <div className="pf-row">
            {failed ? (
              <button className="primary" onClick={() => void persist(review)}>
                Retry save
              </button>
            ) : ready && daily ? (
              <button className="primary" disabled={writing} onClick={daily.leave}>
                Continue daily
              </button>
            ) : ready && loop.compressed ? (
              <button
                className="primary"
                disabled={writing}
                onClick={() => {
                  expand(true);
                  setTempo(next);
                  streak(0);
                  reset();
                }}
              >
                Add surrounding notes
              </button>
            ) : ready && kind === 'recover' ? (
              <button
                className="primary"
                disabled={writing}
                onClick={() => reset(landing(m.steps, bar, Math.random()))}
              >
                Another start
              </button>
            ) : ready && !writing ? (
              <a
                className="action primary"
                href={recordUrl(s, undefined, request.take ?? evidence?.latest.id)}
              >
                Retake passage <Icon name="arrow" size={16} />
              </a>
            ) : null}
            <button
              className={ready ? '' : 'primary'}
              disabled={writing}
              onClick={() => {
                if (ready) streak(0);
                setTempo(next);
                reset();
              }}
            >
              {ready
                ? log.timed && next > bpm
                  ? 'Try ' + next + ' bpm'
                  : 'Repeat'
                : 'Try again'}
            </button>
            {ready && !daily && kind === 'memory' && !writing && (
              <a href={trainingUrl(s, 'recover')}>Practise recovery</a>
            )}
          </div>
          <small>
            {review.screen
              ? 'Screen preview · Unsaved'
              : writing
                ? 'Saving…'
                : failed
                  ? 'Couldn’t save this turn.'
                  : 'Saved · Separate from song progress'}
          </small>
        </section>
        {(!ready || !daily) && buttons}
      </>
    );
  }
  return (
    <>
      {buttons}
      <section className="pf-cover train-cover" style={artwork(s.song)}>
        <small className="pf-label">
          {titles[kind]} · {barText} · {hands[s.part]}
        </small>
        <h2>
          {daily
            ? title
            : kind === 'repair'
              ? loop.compressed
                ? 'Just the join'
                : 'Connect the notes'
              : kind === 'memory'
                ? 'Let the notes disappear'
                : 'Land in bar ' + loop.bar}
        </h2>
        <p>{loop.reason}</p>
        {kind === 'repair' && !busy && !listening && (
          <Guide
            id={'repair/' + selectionKey(s)}
            preview={screen}
            cue="Slow down the join before you loop it."
            build={() => ({
              title,
              why: loop.reason,
              action:
                'Touch the landing silently. Add the note before it, then play the two in rhythm.',
              listen: 'Listen for an extra pause just before the change.',
              apply:
                'Play the join two ways, starting before it and starting on it. Keep the same pulse.',
              notes: loop.clip.map((n) => ({
                ...n,
                at: (n.at * 60) / bpm,
                duration: (n.duration * 60) / bpm,
              })),
              details: loop.steps.map((step) => ({
                label: 'Bar ' + step.bar,
                held: step.held,
              })),
            })}
          />
        )}
        {kind === 'repair' && <Notes loop={loop} selection={s} />}
        <div className="pf-row">
          <button className="primary" disabled={busy} onClick={() => void start()}>
            <Icon name="piano" size={18} />
            {kind === 'repair'
              ? pair
                ? 'Play again'
                : 'Play the loop'
              : kind === 'memory'
                ? 'Play from memory'
                : 'Start at bar ' + loop.bar}
          </button>
          <button
            disabled={busy}
            onClick={() => {
              if (!listening && kind !== 'repair') hear(true);
              void listenScore(
                s.song,
                loop.clip.map((n) => ({
                  ...n,
                  at: (n.at * 60) / bpm,
                  duration: (n.duration * 60) / bpm,
                }))
              );
            }}
          >
            <Icon name={listening ? 'pause' : 'sound'} size={16} />
            {listening ? 'Stop' : kind === 'repair' ? 'Hear it' : 'Hear a hint'}
          </button>
          {kind === 'recover' && new Set(m.steps.map((t) => t.bar)).size > 1 && (
            <button onClick={() => reset(landing(m.steps, bar, Math.random()))}>
              Shuffle
            </button>
          )}
        </div>
        <small>
          {screen
            ? 'Screen preview · Unsaved'
            : timed
              ? 'MIDI · With beat'
              : 'MIDI · Own pace'}{' '}
          ·{' '}
          {kind === 'repair'
            ? (wasPreview === screen ? pair : 0) + ' of 2 clean turns'
            : heard
              ? 'Heard a hint · Practice only'
              : kind === 'memory' && recall
                ? recall.days + ' independent recall days'
                : 'No note prompts'}
        </small>
      </section>
      {kind === 'repair' && (
        <div className="pf-row train-tempo">
          {!screen && (
            <button
              aria-pressed={timed}
              onClick={() => {
                stop();
                click(!beat);
                streak(0);
              }}
            >
              <Icon name="metronome" size={15} /> {timed ? 'Click on' : 'Add click'}
            </button>
          )}
          <label>
            {timed ? 'Click' : 'Example'} · {bpm} bpm
            <input
              aria-label="Tempo"
              type="range"
              min={24}
              max={Math.max(loop.ceiling, bpm)}
              value={bpm}
              onChange={(e) => {
                stop();
                streak(0);
                setTempo(Number(e.target.value));
              }}
            />
          </label>
        </div>
      )}
      {kind === 'repair' && !daily && m.steps.length > loop.steps.length && (
        <div className="train-choose">
          <button
            disabled={!loop.start}
            onClick={() => shift(Math.max(0, loop.start - 2))}
          >
            <Icon name="previous" size={15} /> Previous group
          </button>
          <button
            disabled={loop.end >= m.steps.length}
            onClick={() => shift(Math.min(m.steps.length - 1, loop.end + 1))}
          >
            Next group <Icon name="arrow" size={15} />
          </button>
          {pivot !== undefined && <button onClick={() => shift()}>Back to focus</button>}
        </div>
      )}
      {(message || issue) && <p role="alert">{message || issue}</p>}
    </>
  );
}
