import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { session, useAudioTick, type ClipNote } from '../audio/index.ts';
import { clipLength } from '../daily/music.ts';
import Icon from '../Icon.tsx';
import { dateLabel, excerpt, material, timestamp, type Entry } from './model.ts';

type Track = 'before' | 'after' | 'score' | 'pair';
type Cursor = {
  track: Track;
  position: number;
  start?: number;
  end?: number;
  paused?: boolean;
};

function Roll({
  notes,
  low,
  high,
  pos,
}: {
  notes: ClipNote[];
  low: number;
  high: number;
  pos: number;
}) {
  const width = 392;
  const length = useMemo(() => clipLength(notes) || 1, [notes]);
  // Long performances can contain thousands of attacks. Reuse the drawing
  // between audio ticks and only move the playhead.
  const drawing = useMemo(
    () =>
      notes.map((n, i) => (
        <rect
          key={i}
          x={(n.at / length) * width + 1}
          y={64 - ((n.pitch - low) / Math.max(4, high - low)) * 57}
          rx="2.4"
          width={Math.max(2, (n.duration / length) * width)}
          height="5.5"
          fill="currentColor"
        />
      )),
    [notes, low, high, length]
  );
  const cursor = (pos / length) * width + 1;
  return (
    <svg viewBox="0 0 396 76" preserveAspectRatio="none" aria-hidden="true">
      {[9, 28, 47, 66].map((y) => (
        <path key={y} d={'M0 ' + y + 'h396'} stroke="currentColor" opacity=".12" />
      ))}
      {drawing}
      {pos >= 0 && pos <= length && (
        <g>
          <rect
            x={cursor}
            width={396 - cursor}
            height={76}
            fill="#191824"
            opacity=".42"
          />
          <path d={'M' + cursor + ' 0v76'} stroke="#fff" strokeWidth="1.6" />
        </g>
      )}
    </svg>
  );
}
function facts(e: Entry) {
  const metric =
    e.recital && !e.timed
      ? 'Listening only'
      : e.timed && e.trace?.onTime !== undefined
        ? e.trace.onTime + ' / ' + e.trace.changes + ' on time'
        : e.kind === 'improv'
          ? e.take.notes.length + ' notes'
          : e.take.corrections === 1
            ? '1 correction'
            : e.take.corrections + ' corrections';
  return [
    metric,
    e.timed || e.kind === 'improv' ? e.bpm + ' bpm' : 'Own pace',
    e.memory
      ? 'Memory'
      : e.take.assisted
        ? 'Guides on'
        : e.memory === false
          ? 'With help'
          : 'Guides off',
  ].join(' · ');
}
export default function Player({
  current,
  before,
  bar,
}: {
  current: Entry;
  before?: Entry;
  bar?: number;
}) {
  const [cursor, set] = useState<Cursor>({ track: 'after', position: 0 });
  const [speed, speedTo] = useState(1);
  const [repeat, loop] = useState(false);
  const [error, fail] = useState('');
  const [waiting, wait] = useState(false);
  const request = useRef({ id: 0 });
  const now = useAudioTick(cursor.start !== undefined, 35);
  const latest = useMemo(() => excerpt(current, bar), [current, bar]);
  const earlier = useMemo(() => (before ? excerpt(before, bar) : []), [before, bar]);
  const split = clipLength(earlier) + 0.8;
  const paired = !!earlier.length && !!latest.length;
  const { track, start, position, end } = cursor;
  const exampleNotes = useMemo(() => {
    const sel = current.selection;
    if (!sel) return current.example ?? [];
    return material(bar ? { ...sel, from: bar, to: bar } : sel, current.bpm).example;
  }, [bar, current]);
  const duration =
    track === 'pair'
      ? split + clipLength(latest)
      : track === 'before'
        ? clipLength(earlier)
        : track === 'after'
          ? clipLength(latest)
          : clipLength(exampleNotes);

  const elapsed =
    start === undefined ? position : position + (Math.max(0, now - start) * speed) / 1000;
  const pitches = [...earlier, ...latest].map((n) => n.pitch);
  const low = Math.min(...pitches),
    high = Math.max(...pitches);
  function stop(at?: number) {
    request.current.id++;
    session.stopClip();
    wait(false);
    set({ track, position: at ?? 0, paused: at !== undefined });
  }
  async function play(which: Track, from = 0, ratio = speed) {
    stop();
    fail('');
    const id = request.current.id;
    const notes =
      which === 'pair'
        ? [...earlier, ...latest.map((n) => ({ ...n, at: n.at + split }))]
        : which === 'before'
          ? earlier
          : which === 'after'
            ? latest
            : exampleNotes;
    if (from >= clipLength(notes) - 0.02) from = 0;
    const rest = notes
      .filter((n) => n.at + n.duration > from)
      .map((n) => ({
        ...n,
        at: Math.max(0, n.at - from) / ratio,
        duration: (n.duration - Math.max(0, from - n.at)) / ratio,
      }));
    if (session.status !== 'ready') {
      wait(true);
      await session.startSound();
      if (id !== request.current.id) return;
      wait(false);
    }
    const audio = session.playClip(rest);
    if (!audio) {
      fail('Couldn’t start sound. Try again.');
      return;
    }
    set({ track: which, position: from, start: audio.startsAtMs, end: audio.endsAtMs });
  }
  const running = start !== undefined;
  const toggle = (t: Track) => {
    if (t === track && running) stop(elapsed);
    else void play(t, t === track ? position : 0);
  };
  const finished = useEffectEvent(() => {
    if (repeat) void play(track);
    else stop();
  });
  useEffect(() => {
    if (end === undefined) return;
    const t = window.setTimeout(
      () => finished(),
      Math.max(0, end - performance.now() + 45)
    );
    return () => window.clearTimeout(t);
  }, [end]);
  const hide = useEffectEvent(() => {
    if (running) stop(elapsed);
    else if (waiting) stop();
  });
  useEffect(() => {
    const pending = request.current;
    function hidden() {
      if (document.hidden) hide();
    }
    document.addEventListener('visibilitychange', hidden);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      pending.id++;
      session.stopClip();
    };
  }, []);
  const cards = before ? [before, current] : [current];
  const paused = !!cursor.paused;
  return (
    <div className="pf-player">
      <div className="pf-rolls">
        {cards.map((e) => {
          const first = e === before;
          const t = first ? 'before' : 'after';
          const notes = first ? earlier : latest;
          const pos =
            track === 'pair' && (running || paused)
              ? elapsed - (first ? 0 : split)
              : track === t && (running || paused)
                ? elapsed
                : -1;
          const active = pos >= 0 && pos <= clipLength(notes);
          return (
            <button
              key={e.id}
              className="pf-roll"
              data-before={first}
              aria-pressed={active && running}
              disabled={waiting || !notes.length}
              onClick={() => toggle(t)}
            >
              <span className="pf-row">
                <Icon name={running && t === track ? 'pause' : 'play'} size={16} />
                <b>{first ? 'A · Earlier' : before ? 'B · Selected' : 'Your take'}</b>
                <span>{timestamp(clipLength(notes))}</span>
              </span>
              <small>{dateLabel(e.ts)}</small>
              <Roll notes={notes} low={low} high={high} pos={pos} />
              <small>
                {bar ? 'Bar ' + bar + ' · ' + notes.length + ' notes' : facts(e)}
              </small>
            </button>
          );
        })}
      </div>
      <div className="pf-row pf-transport">
        <button
          className="primary"
          disabled={waiting || !latest.length}
          onClick={() =>
            running
              ? stop(elapsed)
              : paused
                ? void play(track, position)
                : void play(paired ? 'pair' : 'after')
          }
        >
          <Icon name={running ? 'pause' : 'play'} size={16} />
          {running ? 'Pause' : paused ? 'Resume' : paired ? 'Hear A then B' : 'Play take'}
        </button>
        {(current.selection || current.example) && (
          <button
            disabled={waiting}
            onClick={() => toggle('score')}
            aria-pressed={running && track === 'score'}
          >
            <Icon name="song" size={16} />
            {running && track === 'score' ? 'Pause score' : 'Hear score'}
          </button>
        )}
        <button
          aria-pressed={speed === 0.75}
          disabled={waiting}
          onClick={() => {
            const v = speed === 1 ? 0.75 : 1;
            speedTo(v);
            if (running) void play(track, elapsed, v);
          }}
        >
          75% speed
        </button>
        <button aria-pressed={repeat} onClick={() => loop(!repeat)}>
          <Icon name="repeat" size={16} />
          Loop
        </button>
        {(running || paused || waiting) && <button onClick={() => stop()}>Stop</button>}
      </div>
      {(running || paused) && (
        <label className="pf-scrub">
          {track === 'pair'
            ? elapsed >= split
              ? 'B'
              : 'A'
            : track === 'score'
              ? 'Score'
              : track === 'before'
                ? 'Earlier'
                : 'Take'}
          <input
            type="range"
            aria-label="Playback position"
            min={0}
            max={duration}
            step="0.01"
            value={Math.min(duration, elapsed)}
            onChange={(event) => stop(Number(event.target.value))}
          />
          {timestamp(elapsed)} / {timestamp(duration)}
        </label>
      )}
      {waiting && <small role="status">Preparing piano…</small>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
