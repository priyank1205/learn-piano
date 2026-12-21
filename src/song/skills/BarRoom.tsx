import { artForBar, artUrl } from '../../musicality/artistry.ts';
import { fromBar, studyForBar } from '../../technique/passage.ts';
import { Guide } from '../../teaching/Classroom.tsx';

import {
  useEffect,
  useEffectEvent,
  useRef,
  useReducer,
  useState,
  type CSSProperties,
} from 'react';
import Icon from '../../Icon.tsx';
import { useScore } from '../editions/useScore.ts';
import { session, type ClipNote } from '../../audio/index.ts';
import { midi, useMidiState } from '../../midi.ts';
import { store, useProgressStore } from '../../store/index.ts';
import Instrument, { type KeyInput } from '../../first/Instrument.tsx';
import { keyboardRange } from '../../curriculum/check.ts';
import { tracks, type Track } from '../../daily/coach.ts';
import { useLessonSaving, useLessonPause } from '../../daily/lesson.ts';
import { piece, artwork } from '../catalog.ts';
import { hands } from '../course/music.ts';
import { name, playNotes, studyBar } from './bar.ts';
import {
  locationKey,
  latestBar,
  remember,
  sequence,
  suggested,
  type Place,
  type Point,
  type BarHistory,
} from './progress.ts';
import { Attempt, callAndResponse } from './attempt.ts';
import Line from './Line.tsx';
import '../../first/first.css';
import '../../reading/reading.css';
import './skills.css';

export function BarLink({
  link,
  place,
  count,
  onClick,
  busy,
}: {
  place: Place;
  link?: Place;
  count: number;
  onClick: (point: Point) => void;
  busy: boolean;
}) {
  const { settings } = useProgressStore();
  const [picked, pick] = useState<number>();
  const previous = link
    ? { ...link, compact: place.compact }
    : latestBar(settings.barPractice, place);
  const start = picked ? { ...place, bar: picked, side: undefined } : (previous ?? place);
  const { point, notes } = studyBar(start);
  const art =
    start.full && (picked || link) ? artForBar(start.song, start.bar) : undefined;
  const exercise = picked || link ? studyForBar(start, notes) : undefined;
  const work = settings.barPractice?.[locationKey(point)]?.work;
  const done = Object.keys(work ?? {}).length;
  return (
    <>
      <div className="bar-entry">
        <button className="bar-launch" disabled={busy} onClick={() => onClick(point)}>
          <span className="bar-symbol">
            <Icon name="sparkle" size={24} />
          </span>
          <span>
            <strong>Explore bar {point.bar}</strong>
            <small>
              {done
                ? hands[point.side] + ' · ' + done + ' of 4 explored'
                : 'Play by ear · Sight-read · Understand · Improvise'}
            </small>
          </span>
          <Icon name="arrow" />
        </button>
        <select
          aria-label="Pick a bar to explore"
          disabled={busy}
          value=""
          onChange={(e) => pick(Number(e.target.value))}
        >
          <option value="" disabled>
            Pick a bar
          </option>
          {Array.from({ length: count }, (_, i) => (
            <option key={i} value={i + 1}>
              Bar {i + 1}
            </option>
          ))}
        </select>
      </div>
      {art && (
        <a className="song-portfolio text-link" href={artUrl(art.id)}>
          <Icon name="waveform" size={17} /> Interpretation · {art.title}{' '}
          <Icon name="arrow" size={15} />
        </a>
      )}
      {exercise && (
        <a
          className="song-portfolio text-link"
          href={fromBar(exercise.lesson, exercise.place)}
        >
          <Icon name="piano" size={17} /> Technique for bar {point.bar} ·{' '}
          {exercise.lesson.studio!.unit.title} <Icon name="arrow" size={15} />
        </a>
      )}
    </>
  );
}

const short: Record<Track, string> = {
  ear: 'By ear',
  reading: 'Read',
  theory: 'Theory',
  improv: 'Improvise',
};

type Props = {
  place: Place;
  preview: boolean;
  bpm: number;
  leave: (point: Point) => void;
  range?: [number, number];
  initial?: Track;
  reason?: string;
  backToFocus?: () => void;
  applied?: (point: Point, track: Track) => void;
};

function PlayButton({
  title,
  notes,
  playing,
  listen,
  stop,
  check,
  primary,
}: {
  title: string;
  notes: ClipNote[];
  playing: string;
  listen: (title: string, notes: ClipNote[], hear?: boolean) => void;
  stop: () => void;
  check?: boolean;
  primary?: boolean;
}) {
  return (
    <button
      className={primary ? 'primary' : ''}
      disabled={!!playing && playing !== title}
      onClick={() => (playing ? stop() : listen(title, notes, check))}
    >
      <Icon name={playing === title ? 'pause' : 'sound'} size={16} />
      {playing === title ? 'Stop' : title}
    </button>
  );
}

function prompt(a: Attempt) {
  if (a.message) return a.message;
  if (a.finished) return a.feedback;
  const s = a.study;
  if (a.hint && a.next !== undefined)
    return (
      (a.track === 'theory' ? s.theory.hint + ' ' : '') +
      'Play ' +
      name(a.next, s.flats) +
      '.'
    );
  if (a.track === 'ear' && a.ready && new Set(a.target).size === 1)
    return a.target.length === 1
      ? 'Find the note you heard. Try a nearby key if you’re unsure.'
      : 'Find the note and repeat it ' + a.target.length + ' times.';
  if (a.track === 'ear')
    return a.ready
      ? 'Start on ' +
          name(a.target[0]!, s.flats) +
          '. Find what you heard, one key at a time.'
      : 'Listen, hum the sound, then echo it on the piano.';
  if (a.track === 'theory') return s.theory.prompt;
  if (a.track === 'improv') return s.cue;
  if (a.version) return 'One note has changed. Read all the way to the new ending.';
  return (
    'Play ' +
    (s.reduced
      ? s.point.side === 'right'
        ? 'the top note of each change'
        : 'the lowest note of each change'
      : 'the marked notes') +
    ' at your pace. The score waits for you.'
  );
}
function heading(a: Attempt) {
  if (a.finished)
    return {
      ear: 'You found the sound',
      reading: 'Line complete',
      theory: a.study.theory.title,
      improv: 'Listen to your answer',
    }[a.track];
  if (a.track === 'ear')
    return a.target.length === 1 ? 'Find one note' : 'Echo ' + a.target.length + ' notes';
  if (a.track === 'reading') return a.version ? 'Read a new ending' : 'Follow the staff';
  if (a.track === 'theory') return a.study.theory.title;
  return 'Answer the phrase';
}

export default function BarRoom({
  place,
  preview,
  bpm,
  leave,
  range,
  initial,
  reason,
  backToFocus,
  applied,
}: Props) {
  useScore(place.song, place.full);
  const device = useMidiState();
  const [history, save] = useState<BarHistory>(() =>
    preview ? {} : (store.settings.barPractice ?? {})
  );
  const [attempt, setAttempt] = useState(() => {
    const s = studyBar(place);
    return new Attempt(
      s,
      initial ?? suggested(history[locationKey(s.point)]?.work ?? {}, Date.now())
    );
  });
  const [, refresh] = useReducer((n) => n + 1, 0);
  const [paused, pause] = useState(false);
  const [saving, wait] = useState(false);
  const [failed, fail] = useState(false);
  const [error, problem] = useState('');
  const [playing, play] = useState('');
  const timer = useRef<number | undefined>(undefined);
  const { study: s, track, finished, hint, ready } = attempt;
  const { point, flats } = s;
  const { song, bar, side } = point;
  const log = history[locationKey(point)]?.work ?? {};
  const prior = log.improv?.take;
  const next = sequence.find((t) => t !== track && !log[t]);
  const creative = track === 'improv';
  const reading = track === 'reading';
  const ear = track === 'ear';
  const keys = creative ? s.palette : attempt.target;
  const low = Math.min(...keys),
    high = Math.max(...keys);
  const board = keyboardRange(low, high);
  const example = playNotes(attempt.line, bpm);
  const call = playNotes(s.line, bpm);
  const barNotes = playNotes(s.notes, bpm);
  const connected = preview || !!device.connectedInput;
  const returning = backToFocus ? 'Back to focus' : 'Back to piece';
  const canPlay = !playing && !finished && ready && !paused && connected;
  useLessonSaving(saving);
  useLessonPause(paused);
  function stop() {
    if (timer.current !== undefined) attempt.resume(performance.now());
    window.clearTimeout(timer.current);
    timer.current = undefined;
    session.stopClip();
    play('');
  }
  function listen(title: string, notes: ClipNote[], hear = false) {
    stop();
    problem('');
    attempt.suspend(performance.now());
    const playback = session.playClip(notes);
    if (!playback) {
      attempt.resume(performance.now());
      problem('Sound couldn’t start. Try again.');
      return;
    }
    play(title);
    timer.current = window.setTimeout(
      () => {
        attempt.resume(performance.now());
        if (hear) attempt.hear();
        play('');
        timer.current = undefined;
      },
      Math.max(0, playback.endsAtMs - performance.now())
    );
  }
  function suspend() {
    stop();
    session.panic();
    attempt.suspend(performance.now());
    pause(true);
  }
  const interrupt = useEffectEvent(suspend);
  useEffect(() => {
    window.scrollTo(0, 0);
    const off = preview ? undefined : midi.onDisconnect(() => interrupt());
    const hidden = () => {
      if (document.hidden) interrupt();
    };
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.repeat) interrupt();
    };
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('keydown', keydown);
    return () => {
      window.clearTimeout(timer.current);
      session.stopClip();
      session.panic();
      off?.();
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('keydown', keydown);
    };
  }, [preview]);
  function change(t: Track, loc: Place = point, version = 0) {
    stop();
    problem('');
    fail(false);
    window.scrollTo(0, 0);
    setAttempt(new Attempt(studyBar(loc), t, version));
  }
  async function complete() {
    const entry = attempt.evidence(Date.now());
    if (!entry) return;
    fail(false);
    const updated = remember(
      preview ? history : store.settings.barPractice,
      point,
      track,
      entry
    );
    if (!preview) {
      wait(true);
      try {
        await store.writeSettings({ barPractice: updated });
      } catch {
        fail(true);
        return;
      } finally {
        wait(false);
      }
    }
    save(updated);
    applied?.(point, track);
  }
  function input(event: KeyInput) {
    if (!canPlay || attempt.finished) return;
    attempt.key(event);
    refresh();
    if (attempt.finished) void complete();
  }
  function back() {
    stop();
    leave(point);
    window.scrollTo(0, 0);
  }
  const player = { playing, listen, stop };
  const readLine = (
    <Line
      line={attempt.line}
      cursor={attempt.cursor}
      labels={hint || finished}
      flats={flats}
      elise={song === 'fur-elise'}
    />
  );
  const note = (p: number) => name(p, flats);
  return (
    <section className="bar-room" style={artwork(song)}>
      <div className="bar-top">
        <button disabled={saving} onClick={backToFocus ?? back}>
          <Icon name="previous" size={16} />
          {returning}
        </button>
        <span>
          {piece(song).title} · Bar {bar}
        </span>
        {!paused && connected && (
          <button onClick={suspend}>
            <Icon name="pause" size={15} />
            Pause
          </button>
        )}
      </div>
      {paused || !connected ? (
        <div className="bar-card">
          <h1>{connected ? 'Take a breath' : 'Keyboard disconnected'}</h1>
          <p>
            {connected
              ? 'Your place is here.'
              : 'Reconnect your MIDI keyboard to resume.'}
          </p>
          <button
            className="primary"
            disabled={!connected}
            onClick={() => {
              attempt.resume(performance.now());
              pause(false);
            }}
          >
            Resume
          </button>
        </div>
      ) : (
        <>
          {reason && bar === place.bar && initial === track && !finished && (
            <p className="coach-reason">{reason}</p>
          )}
          <div className="bar-tabs" role="group" aria-label="Practise this bar">
            {sequence.map((t) => (
              <button
                key={t}
                aria-pressed={track === t}
                disabled={saving}
                onClick={() => {
                  if (t !== track) change(t);
                }}
              >
                <Icon name={tracks[t].icon} size={17} />
                {short[t]}
                {log[t] && (
                  <span className="bar-check" aria-label="Practised">
                    <Icon name="check" size={14} />
                  </span>
                )}
              </button>
            ))}
          </div>
          {!playing && !saving && !finished && ready && !attempt.take.length && (
            <Guide
              id={'bar/' + locationKey(point) + '/' + track}
              preview={preview}
              auto={false}
              cue={
                creative
                  ? 'Try this bar in smaller steps.'
                  : 'Work through this bar with hints.'
              }
              before={() => {
                if (!creative && !hint) attempt.guide();
              }}
              build={() => ({
                title: piece(song).title + ' · Bar ' + bar,
                why:
                  track === 'theory'
                    ? s.theory.hint
                    : creative
                      ? s.cue
                      : reading
                        ? 'The notes that rise on the staff move to the right on the keyboard. Follow the line through this bar.'
                        : 'Listen to the shape of this bar. Sing the first sound and slide your voice to the next.',
                focus: attempt.cursor || undefined,
                action: prompt(attempt),
                listen: creative
                  ? 'Echo the idea once. Change one note when you answer.'
                  : 'Sing your line before playing it. Find where it sits in the full bar.',
                apply: creative
                  ? 'Keep the same beginning and give it your own ending.'
                  : 'Play the whole bar and listen for that same sound.',
                notes: creative
                  ? call
                  : track === 'theory'
                    ? attempt.target.map((pitch, i) => ({
                        pitch,
                        at: i * 0.8,
                        duration: 0.7,
                      }))
                    : example,
                compare: {
                  title: 'Full bar',
                  notes: barNotes,
                  cue: 'Hear how your part fits with the other notes.',
                },
              })}
            />
          )}
          <div className="bar-card">
            <div className="bar-context">
              <span>
                {tracks[track].name} · {hands[side]}
              </span>
              {(s.both || (range && range[0] !== range[1])) && (
                <div>
                  {s.both && (
                    <button
                      disabled={saving}
                      onClick={() =>
                        change(track, {
                          ...point,
                          side: side === 'left' ? 'right' : 'left',
                        })
                      }
                    >
                      Switch hand
                    </button>
                  )}
                  {range && range[0] !== range[1] && (
                    <select
                      aria-label="Choose a bar"
                      disabled={saving}
                      value={bar}
                      onChange={(e) =>
                        change(track, { ...point, bar: Number(e.target.value) })
                      }
                    >
                      {Array.from({ length: range[1] - range[0] + 1 }, (_, i) => (
                        <option key={i} value={range[0] + i}>
                          Bar {range[0] + i}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
            </div>
            <h1>{heading(attempt)}</h1>
            <p role="status">
              {playing
                ? finished
                  ? 'Playing · ' + playing
                  : 'Listen first. Your turn comes after the piano.'
                : prompt(attempt)}
            </p>
            {reading ? (
              readLine
            ) : !finished && creative ? (
              <div className="bar-chips" aria-label="Suggested notes">
                {s.palette.map((p) => (
                  <span key={p}>{note(p)}</span>
                ))}
              </div>
            ) : (
              !finished && (
                <div className="bar-chips" aria-label="Notes to play">
                  {attempt.target.map((p, i) => (
                    <span
                      key={i}
                      data-reached={i < attempt.cursor}
                      data-current={i === attempt.cursor && ready}
                    >
                      {i < attempt.cursor || hint ? note(p) : '·'}
                    </span>
                  ))}
                </div>
              )
            )}
            {finished ? (
              <div className="bar-controls">
                {creative ? (
                  <>
                    <PlayButton
                      {...player}
                      title="Phrase + my reply"
                      notes={callAndResponse(call, attempt.take)}
                      primary
                    />
                    <PlayButton {...player} title="Just my reply" notes={attempt.take} />
                  </>
                ) : (
                  <>
                    {<PlayButton {...player} title="Hear full bar" notes={barNotes} />}
                    {reading && (
                      <button
                        disabled={saving}
                        onClick={() => change(track, point, attempt.version + 1)}
                      >
                        Read a new ending
                      </button>
                    )}
                  </>
                )}
                <button
                  disabled={saving}
                  onClick={() => change(track, point, attempt.version)}
                >
                  <Icon name="repeat" size={15} />
                  Try again
                </button>
              </div>
            ) : (
              <div className="bar-controls">
                {creative ? (
                  <>
                    {<PlayButton {...player} title="Hear the phrase" notes={call} />}
                    <button
                      disabled={!attempt.canFinish || !!playing}
                      className="primary"
                      onClick={() => {
                        attempt.finish(performance.now());
                        refresh();
                        void complete();
                        listen('Phrase + my reply', callAndResponse(call, attempt.take));
                      }}
                    >
                      Finish reply{attempt.take.length ? ' · ' + attempt.take.length : ''}
                    </button>
                    {attempt.take.length > 0 ? (
                      <button onClick={() => change(track)}>Start over</button>
                    ) : (
                      prior && <PlayButton {...player} title="Last reply" notes={prior} />
                    )}
                  </>
                ) : (
                  <>
                    <PlayButton
                      {...player}
                      title={
                        ear
                          ? ready
                            ? 'Listen again'
                            : 'Listen'
                          : reading
                            ? 'Hear line'
                            : 'Hear full bar'
                      }
                      notes={ear || reading ? example : barNotes}
                      check
                      primary={!ready}
                    />
                    {ear && ready && (
                      <PlayButton
                        {...player}
                        title="Slower"
                        notes={playNotes(attempt.line, bpm * 0.65)}
                        check
                      />
                    )}
                    {ready && (
                      <button
                        disabled={!!playing}
                        aria-pressed={hint}
                        onClick={() => {
                          attempt.guide();
                          refresh();
                        }}
                      >
                        {hint ? 'Hide hint' : reading ? 'Show notes' : 'Show a hint'}
                      </button>
                    )}
                    {(attempt.cursor > 0 || attempt.misses > 0) && (
                      <button onClick={() => change(track, point, attempt.version)}>
                        Restart
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
            {error && <p role="alert">{error}</p>}
          </div>
          {!finished && (
            <div
              className="read-board"
              style={{ '--whites': board.whites } as CSSProperties}
            >
              <Instrument
                preview={preview}
                onKey={input}
                range={board.range}
                bindings={board.bindings}
                sharps={!flats}
                caption={preview ? 'Screen · Unsaved' : 'MIDI keyboard'}
                reference={
                  ear && ready && new Set(attempt.target).size > 1
                    ? attempt.target[0]
                    : undefined
                }
                guide={
                  !canPlay
                    ? []
                    : creative
                      ? s.palette
                      : hint && attempt.next !== undefined
                        ? [attempt.next]
                        : []
                }
              >
                {playing
                  ? 'Listen first'
                  : !ready
                    ? 'Listen before playing'
                    : creative
                      ? 'Play 2 or more notes'
                      : hint && attempt.next !== undefined
                        ? 'Play ' + note(attempt.next)
                        : 'At your pace'}
              </Instrument>
            </div>
          )}
          {finished ? (
            <div className="bar-finish">
              <small>
                {preview
                  ? 'Preview · Unsaved'
                  : saving
                    ? 'Saving…'
                    : failed
                      ? 'Couldn’t save this attempt.'
                      : 'Saved with this bar'}
                {!creative && (attempt.assisted || attempt.misses > 0)
                  ? ' · With help'
                  : ''}
              </small>
              <div className="bar-controls">
                {failed && <button onClick={() => void complete()}>Retry save</button>}
                {next && !applied && (
                  <button
                    className="primary"
                    disabled={saving}
                    onClick={() => change(next)}
                  >
                    Next · {tracks[next].name}
                    <Icon name="arrow" size={16} />
                  </button>
                )}
                <button
                  className={!next || applied ? 'primary' : ''}
                  disabled={saving}
                  onClick={back}
                >
                  {applied ? 'Continue daily' : 'Return to ' + piece(song).title}
                  <Icon name="arrow" size={16} />
                </button>
              </div>
            </div>
          ) : (
            <small className="bar-foot">
              {point.full
                ? point.compact
                  ? '61-key score'
                  : 'As written'
                : '8-bar arrangement'}{' '}
              ·{' '}
              {preview
                ? 'Connect MIDI in the piece to save progress.'
                : 'Your work here is separate from course passes.'}
            </small>
          )}
        </>
      )}
    </section>
  );
}
