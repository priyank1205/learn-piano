import { Guide } from '../teaching/Classroom.tsx';

import { useEffect, useRef, useState } from 'react';
import { beatIndexAt, session, type PulsePlan } from '../audio/index.ts';
import type { NormalizedEvent } from '../midi.ts';
import { store } from '../store/index.ts';
import { noteNameOf } from '../theory.ts';
import Icon from '../Icon.tsx';
import Instrument, { type KeyInput } from './Instrument.tsx';
import { skills, type Probe, type Finding, type Level } from './profile.ts';
import {
  checkGroup,
  clusterMs,
  previewShape,
  checkTimed,
  question,
  settleMs,
  timedSpec,
  type Result,
} from './check.ts';

interface Props {
  lesson?: boolean;
  probe: Probe;
  preview: boolean;
  done: (finding: Finding) => void;
  finish: (finding?: Finding) => void;
}

export default function Challenge(props: Props) {
  const [attempt, setAttempt] = useState(0);
  return (
    <Attempt
      key={attempt}
      {...props}
      retry={() => setAttempt((a) => a + 1)}
      repeated={attempt > 0}
    />
  );
}

function Attempt({
  probe,
  preview,
  done,
  retry,
  repeated,
  finish,
  lesson,
}: Props & { retry: () => void; repeated: boolean }) {
  const [q] = useState(() => question(probe));
  const ear = probe.skill === 'ear';
  const [result, setResult] = useState<Result | null>(null);
  const [guided, setGuided] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [heard, setHeard] = useState(false);
  const [pulse, setPulse] = useState<PulsePlan | null>(null);
  const [beat, setBeat] = useState(-4);
  const nextAction = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (result) nextAction.current?.focus({ preventScroll: true });
  }, [result]);
  const [part, setPart] = useState(0);
  const [selection, setSelection] = useState<number[]>([]);
  const [last, setLast] = useState<number[]>([]);
  const events = useRef<NormalizedEvent[]>([]);
  const group = useRef<number[]>([]);
  const index = useRef(0);
  const complete = useRef(false);
  const readyAt = useRef(0);
  const slowest = useRef<Level>('Fluent');
  const timer = useRef<number>(0);
  const target = q.targets[part]!;
  const chord = target.length > 1;
  const canHint = !q.bpm && (!ear || heard);
  useEffect(() => {
    readyAt.current = performance.now();
    return () => {
      window.clearTimeout(timer.current);
      session.stopPulse();
    };
  }, []);

  function playEar() {
    const audio = session.playSequence(q.targets.flat(), 0.58);
    if (!audio) return;
    slowest.current = 'Fluent';
    index.current = 0;
    group.current = [];
    events.current = [];
    setLast([]);
    setPart(0);
    setPlaying(true);
    setHeard(false);
    readyAt.current = audio.endsAtMs;
    timer.current = window.setTimeout(
      () => {
        setPlaying(false);
        setHeard(true);
      },
      Math.max(0, audio.endsAtMs - performance.now())
    );
  }

  function startBeat() {
    if (!q.bpm) return;
    const plan = session.startPulse({
      bpm: q.bpm,
      countInBeats: 4,
      beats: q.targets.length,
    });
    if (plan) setPulse(plan);
  }
  useEffect(() => {
    if (!pulse) return;
    const spec = timedSpec(probe, q, pulse.gridStartMs, store.settings);
    let frame: number;
    function update() {
      if (!pulse || complete.current) return;
      const now = performance.now();
      const next = beatIndexAt(pulse, now);
      setBeat(next);
      const verdict = checkTimed(events.current, spec, q, now);
      if (verdict) {
        session.stopPulse();
        complete.current = true;
        if (preview) {
          const enough = q.targets.every(([pitch], i) => group.current[i] === pitch);
          setResult({
            level: enough ? 'Strong' : null,
            matched: enough,
            message: enough
              ? 'You played through the clicks. MIDI measures the timing.'
              : 'Try the marked keys in order, after four clicks.',
          });
        } else setResult(verdict);
      } else frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [pulse, probe, q, preview]);

  function resolve() {
    const expected = q.targets[index.current]!;
    const played = group.current;
    const lastAt = events.current.at(-1)?.ts;
    const midi = preview
      ? null
      : checkGroup(probe, expected, events.current, readyAt.current, store.settings);
    // On-screen taps let a visitor assemble a shape. Never manufacture MIDI or timing evidence.
    const { matched, bass } = midi ?? previewShape(probe, expected, played);
    if (preview && played.length > 1) session.play(played, 0.6);
    const level = midi?.level ?? 'Strong';
    if (level === 'Developing' || (level === 'Strong' && slowest.current === 'Fluent'))
      slowest.current = level;
    setLast(played);
    group.current = [];
    events.current = [];
    setSelection([]);
    if (!matched || index.current === q.targets.length - 1) {
      complete.current = true;
      setResult({
        matched,
        level: matched ? slowest.current : 'Exploring',
        message: matched
          ? q.success
          : bass
            ? 'Right notes. Change which one is lowest.'
            : q.tip,
      });
    } else {
      index.current++;
      setPart(index.current);
      readyAt.current = lastAt ?? performance.now();
    }
  }
  function receive({ pitch, down, event, ts }: KeyInput) {
    if (complete.current || ts < readyAt.current || (ear && !heard)) return;
    if (q.bpm) {
      if (!pulse) return;
      if (event) events.current.push(event);
      if (down && ts >= pulse.gridStartMs - pulse.beatSec * 500)
        group.current.push(pitch);
      return;
    }
    if (!down) return;
    // A quicker chord change can land inside the previous chord's settling window.
    const first = events.current[0];
    if (event && probe.skill === 'changes' && first && event.ts - first.ts > clusterMs) {
      window.clearTimeout(timer.current);
      resolve();
      if (complete.current) return;
    }
    const expected = q.targets[index.current]!;
    if (event) events.current.push(event);
    group.current.push(pitch);
    if (expected.length === 1) {
      resolve();
      return;
    }
    if (preview) {
      setSelection([...group.current]);
      if (group.current.length === expected.length) resolve();
    } else {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(resolve, settleMs);
    }
  }
  const feedback = result?.message;
  const finding = result?.matched && (guided || repeated) ? 'Developing' : result?.level;
  const labels = q.targets.map((keys) => keys.map((n) => noteNameOf(n)).join(' '));
  const active = beat < 0 ? beat + 4 : beat;
  const displayGuide =
    (!q.bpm && result && !result.matched) || guided
      ? target
      : q.bpm
        ? q.targets.flat()
        : ear && heard && part === 0
          ? [60]
          : [];
  const hint = lesson
    ? 'Tap your foot for four clicks. Keep it going while you play C on the next four.'
    : preview && chord
      ? probe.skill === 'inversions'
        ? q.detail + ' Tap one key at a time.'
        : probe.skill === 'changes'
          ? 'Tap three keys for each chord. Any inversion works.'
          : 'Tap three keys, one at a time.'
      : q.detail;
  return (
    <>
      {lesson && q.bpm && !pulse && !result && !playing && (
        <Guide
          id="first/rhythm"
          preview={preview}
          cue="Find the beat before the count-in."
          build={() => ({
            title: 'Feel the beat first',
            why: 'An even beat is like walking. The space between steps stays the same.',
            action: hint,
            listen:
              'Say “one, two, three, four” along with the piano. Keep counting when it stops.',
            apply:
              'Keep your foot going through the four clicks. Add middle C on the next beat.',
            notes: q.targets.flatMap((keys, i) =>
              keys.map((pitch) => ({ pitch, at: (i * 60) / q.bpm!, duration: 0.45 }))
            ),
            details: q.targets.map((_, i) => ({
              label: 'Beat ' + (i + 1),
              finger: 'Thumb · 1',
            })),
          })}
        />
      )}
      <section className="first-prompt">
        <div className="date-line">
          <Icon name={ear ? 'ear' : q.bpm ? 'metronome' : 'piano'} />
          {lesson ? 'One small lesson' : 'Skill check'} · {skills[probe.skill]}
          {probe.difficulty === 'gentle'
            ? ' · A smaller step'
            : probe.difficulty === 'stretch'
              ? ' · A little further'
              : ''}
        </div>
        <h1>{lesson ? 'Feel the beat first' : q.title}</h1>
        <p aria-live="polite" className={result?.matched ? 'confirmed' : ''}>
          {feedback ??
            (playing
              ? 'Listen…'
              : guided
                ? 'Follow the marked keys. ' + labels[part]
                : hint)}
        </p>
        {q.bpm && (
          <div className="beat-line" aria-live="off">
            <span>
              {pulse && !result ? (beat < 0 ? 'Listen' : 'Play') : q.bpm + ' bpm'}
            </span>
            {(pulse && beat < 0 && !result ? ['1', '2', '3', '4'] : labels).map(
              (n, i) => (
                <span
                  key={i}
                  className={pulse && !result && i === active ? 'sounding' : ''}
                >
                  {n}
                </span>
              )
            )}
          </div>
        )}
        {!q.bpm && q.targets.length > 1 && (
          <div className="beat-line">
            {q.targets.map((_, i) => (
              <span key={i} className={i === part ? 'sounding' : ''}>
                {ear
                  ? i === 0
                    ? 'C4'
                    : guided || result
                      ? labels[i]
                      : '?'
                  : ['C', 'Am', 'F'][i]}
              </span>
            ))}
          </div>
        )}
        <div className="first-actions">
          {result ? (
            <>
              {finding && (
                <button
                  ref={nextAction}
                  className="primary"
                  onClick={() => done(finding)}
                >
                  {lesson ? 'See my plan' : 'Continue'} <Icon name="arrow" />
                </button>
              )}
              <button
                className={result.level === null ? 'primary' : 'plain'}
                onClick={retry}
              >
                <Icon name="repeat" /> Try again
              </button>
            </>
          ) : (
            <>
              {ear && (
                <button
                  className={heard ? '' : 'primary'}
                  onClick={playEar}
                  disabled={playing}
                >
                  <Icon name="sound" />
                  {heard ? 'Listen again' : 'Play melody'}
                </button>
              )}
              {q.bpm &&
                (!pulse ? (
                  <button className="primary" onClick={startBeat}>
                    <Icon name="play" /> Start clicks
                  </button>
                ) : (
                  <button onClick={retry}>Stop clicks</button>
                ))}
              {canHint && !guided && (
                <button onClick={() => setGuided(true)}>
                  <Icon name="sparkle" /> Show keys
                </button>
              )}
              {(selection.length > 0 || part > 0) && (
                <button className="plain" onClick={retry}>
                  Reset
                </button>
              )}
            </>
          )}
          {!result?.level && (
            <button className="plain" onClick={() => done('Skipped')}>
              Skip this
            </button>
          )}
        </div>
      </section>
      <Instrument
        onKey={receive}
        preview={preview}
        guide={displayGuide}
        selected={selection}
        caption={
          playing
            ? 'Listen first'
            : preview
              ? 'Your keyboard'
              : result
                ? 'Played'
                : 'Listening'
        }
      >
        {selection.length
          ? selection.map((n) => noteNameOf(n)).join('  ·  ')
          : last.length
            ? last.map((n) => noteNameOf(n)).join('  ·  ')
            : undefined}
      </Instrument>
      {!lesson && (
        <button className="plain end-check" onClick={() => finish(finding ?? undefined)}>
          Finish assessment early
        </button>
      )}
    </>
  );
}
