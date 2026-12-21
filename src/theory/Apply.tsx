import { useEffect, useMemo, useRef, useState } from 'react';
import { midi, useMidiState, type NormalizedEvent } from '../midi.ts';
import { useDailyLesson } from '../daily/lesson.ts';
import Icon from '../Icon.tsx';
import { Rehearsal } from '../daily/music.ts';
import { noteNameOf, pitchClassOf } from '../theory.ts';
import type { KeyInput } from '../first/Instrument.tsx';
import Keyboard from '../ear/Keyboard.tsx';
import { rhythmCells } from './basics.ts';
import { bounds, pretty, studyOf, type Lesson } from './music.ts';
import { physicalMatch, type Work } from './check.ts';
import type { Topic } from './course.ts';
import { useListen } from './useListen.ts';

type Props = {
  topic: Topic;
  l: Lesson;
  complete: (work: Work) => void;
  markPractice: () => void;
};
function BeatBuilder({ l, topic, complete, markPractice }: Props) {
  const p = useListen();
  const goal = l.rhythm!.map((n) => n === 'x');
  const [chosen, set] = useState(() => goal.map(() => false));
  const [hint, show] = useState(false);
  const [misses, count] = useState(0);
  const [wrong, mark] = useState<number>();
  const [start] = useState(() => performance.now());
  const group = 1 / l.target[0]!.beats;
  const mine = rhythmCells(
    chosen.map((n) => (n ? 'x' : topic.id === 'space' ? '.' : '-')).join(''),
    group
  );
  function check() {
    p.halt();
    const trouble = goal.findIndex((n, i) => n !== chosen[i]);
    if (trouble >= 0) {
      markPractice();
      count(misses + 1);
      mark(trouble);
      return;
    }
    complete({
      source: 'rhythm',
      helped: hint,
      mistakes: misses,
      events: [],
      started: start,
      ms: Math.min(180000, performance.now() - start),
    });
  }
  return (
    <>
      <div className="th-panel">
        <h2>{l.task}</h2>
        <p>Tap a slot to start a note there. Tap again to remove it.</p>
        <div className="th-beats">
          {chosen.map((active, i) => (
            <button
              key={i}
              aria-label={'Slot ' + (i + 1)}
              aria-pressed={active}
              data-playing={p.index === i}
              data-wrong={wrong === i}
              onClick={() => {
                p.halt();
                mark(undefined);
                set(chosen.map((n, k) => (k === i ? !n : n)));
              }}
            >
              <span>{mine[i]!.label}</span>
              <b>{active ? '●' : '·'}</b>
            </button>
          ))}
        </div>
        <div className="th-actions">
          <button
            disabled={p.busy}
            onClick={() =>
              p.playing
                ? p.halt()
                : void p.hear(mine, topic.id === 'compound' ? 60 : 78, true)
            }
          >
            <Icon name={p.playing ? 'pause' : 'sound'} />
            {p.playing ? 'Stop' : 'Hear mine'}
          </button>
          <button
            onClick={() => {
              markPractice();
              show(true);
              void p.hear(l.target, topic.id === 'compound' ? 60 : 78, true);
            }}
          >
            Hear a hint
          </button>
          <button className="primary" onClick={check}>
            Check rhythm <Icon name="arrow" />
          </button>
        </div>
        <p role="status">
          {wrong !== undefined
            ? 'Slot ' +
              (wrong + 1) +
              (goal[wrong] ? ' needs a new note.' : ' should have no new note.')
            : hint
              ? l.hint
              : 'The low sound keeps the beat. Your notes play above it.'}
        </p>
      </div>
      {p.issue && <p role="alert">{p.issue}</p>}
    </>
  );
}

export function PlayBuilder({
  l,
  id,
  range,
  complete,
  markPractice,
}: {
  l: Pick<Lesson, 'task' | 'target' | 'hint'>;
  id: string;
  range: [number, number];
  complete: (work: Work) => void;
  markPractice?: () => void;
}) {
  const daily = useDailyLesson();
  const [preview, change] = useState(daily?.preview ?? !midi.connectedInput);
  const [version, restart] = useState(0);
  const [lost, setLost] = useState(false);
  const [needed, helped] = useState(false);
  const [hint, hintOn] = useState(false);
  const [message, say] = useState('');
  const [, refresh] = useState(0);
  const [hand, replaceHand] = useState(() => new Rehearsal());
  const p = useListen();
  const device = useMidiState();
  const study = useMemo(() => studyOf(l.target), [l]);
  const playRef = useRef({
    events: [] as NormalizedEvent[],
    from: 0,
    started: 0,
    ms: 0,
    last: 0,
    done: false,
    slips: 0,
  });
  const pos = Math.min(hand.cursor, study.steps.length - 1);
  const target = study.steps[pos]!;
  const name = pretty(l.target[pos]!.notes.join(' + '));
  useEffect(() => {
    const reset = () => {
      hand.releaseAll(performance.now());
      playRef.current.last = 0;
      refresh((x) => x + 1);
    };
    const off = preview
      ? () => {}
      : midi.onDisconnect(() => {
          reset();
          setLost(true);
        });
    window.addEventListener('blur', reset);
    return () => {
      off();
      window.removeEventListener('blur', reset);
    };
  }, [hand, preview]);

  function reset(screen: boolean) {
    p.halt();
    setLost(false);
    if (playRef.current.started) {
      markPractice?.();
      helped(true);
    }
    playRef.current = {
      events: [],
      from: 0,
      started: 0,
      ms: 0,
      last: 0,
      done: false,
      slips: 0,
    };
    hand.releaseAll(performance.now());
    replaceHand(new Rehearsal());
    change(screen);
    say('');
    hintOn(false);
    restart((x) => x + 1);
  }

  async function connect() {
    if (preview || lost || !device.connectedInput) {
      if (await p.prepare(false)) reset(false);
    } else reset(true);
  }
  function play(input: KeyInput) {
    const r = playRef.current;
    if (r.done || lost || p.busy || p.playing) {
      if (!input.down) hand.release(input.pitch, input.ts);
      return;
    }
    if (!r.started && !input.down) return;
    r.started ||= input.ts;
    if (r.last) r.ms += Math.min(10000, Math.max(0, input.ts - r.last));
    r.last = input.ts;
    if (input.event) r.events.push(input.event);
    const i = hand.cursor;
    const step = study.steps[i]!;
    if (input.down) {
      if (!step.keys.includes(input.pitch)) {
        r.slips++;
        markPractice?.();
        const closest = step.keys.reduce((a, b) =>
          Math.abs(a - input.pitch) <= Math.abs(b - input.pitch) ? a : b
        );
        const same = step.keys.find((k) => pitchClassOf(k) === pitchClassOf(input.pitch));
        say(
          'You played ' +
            pretty(noteNameOf(input.pitch)) +
            '. ' +
            (same !== undefined
              ? 'Right note name. Find it in a ' +
                (same > input.pitch ? 'higher' : 'lower') +
                ' octave.'
              : 'Try a little ' + (closest > input.pitch ? 'higher.' : 'lower.'))
        );
      } else say('');
    }
    if (hand.play(input, step, preview, needed, true)) {
      if (
        !preview &&
        step.keys.length > 1 &&
        !physicalMatch(l, i, r.events.slice(r.from), id)
      )
        r.slips++;
      r.from = r.events.length;
      hintOn(false);
      say('');
      if (hand.cursor === study.steps.length) {
        r.done = true;
        complete({
          source: preview ? 'screen' : 'midi',
          helped: needed,
          mistakes: r.slips,
          events: r.events,
          started: r.started,
          ms: r.ms,
        });
        return;
      }
    }
    refresh((x) => x + 1);
  }
  const guide = hint ? target.keys.filter((n) => !hand.selected.includes(n)) : [];
  return (
    <>
      <div className="th-panel">
        <h2>{pretty(l.task)}</h2>
        {['numbers', 'transpose'].includes(id) && (
          <p>
            Use root position. Keep the bass notes in the octave starting at{' '}
            {pretty(l.target[0]!.notes[0]!)}.
          </p>
        )}
        <div className="th-slots" aria-label="Progress">
          {l.target.map((c, i) => (
            <span key={i} data-active={i === pos} data-done={i < pos}>
              {i < pos ? pretty(c.notes.join(' · ')) : i === pos && hint ? name : i + 1}
            </span>
          ))}
        </div>
        <p role="status">
          {message ||
            (hint
              ? 'Play ' + name
              : target.keys.length > 1
                ? preview
                  ? 'Tap the ' +
                    target.keys.length +
                    ' notes of the chord, one at a time.'
                  : 'Play all ' + target.keys.length + ' notes together.'
                : 'One note at a time. Take as long as you need.')}
        </p>
      </div>
      <Keyboard
        noteLabelsOnly
        key={version}
        preview={preview}
        caption={preview ? 'On screen' : 'MIDI'}
        range={range}
        disabled={p.busy || p.playing}
        connect={() => void connect()}
        play={play}
        guide={guide}
        selected={hand.selected}
      />
      {(p.issue || lost) && (
        <p role="alert">
          {p.issue || 'Keyboard disconnected. Reconnect or use the screen.'}
        </p>
      )}
      <div className="th-actions">
        <button
          onClick={() => {
            markPractice?.();
            helped(true);
            say('');
            hintOn(true);
            void p.hear([l.target[pos]!]);
          }}
          disabled={p.busy}
        >
          Show next {target.keys.length > 1 ? 'chord' : 'note'}
        </button>
        <button
          onClick={() => {
            markPractice?.();
            helped(true);
          }}
        >
          Give me a clue
        </button>
        {lost &&
          (daily ? (
            <button onClick={() => void connect()}>Reconnect</button>
          ) : (
            <button onClick={() => reset(true)}>Use screen</button>
          ))}
        <button onClick={() => reset(preview)}>
          <Icon name="repeat" size={15} /> Restart
        </button>
      </div>
      {needed && <p className="th-advice">{pretty(l.hint)} This is a practice take.</p>}
    </>
  );
}
export default function Apply(props: Props) {
  return props.l.rhythm ? (
    <BeatBuilder {...props} />
  ) : (
    <PlayBuilder {...props} id={props.topic.id} range={bounds(props.topic.id, props.l)} />
  );
}
