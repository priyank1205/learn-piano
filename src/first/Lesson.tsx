import { Guide } from '../teaching/Classroom.tsx';

import { useEffect, useRef, useState } from 'react';
import { session } from '../audio/index.ts';
import { keyName } from '../theory.ts';
import Icon from '../Icon.tsx';
import Instrument, { type KeyInput } from './Instrument.tsx';
import { major, minor, line } from './check.ts';
import { lessonFor, type FirstRun } from './profile.ts';
import Challenge from './Challenge.tsx';

type Step = { keys: number[]; text: string };
interface Lesson {
  title: string;
  steps: Step[];
  takeaway: string;
}
function lesson(run: FirstRun): Lesson {
  switch (lessonFor(run)) {
    case 'keys':
      return {
        title: 'Find the pattern',
        steps: [
          {
            keys: [60],
            text: 'Find the pair of black keys near the middle. Play the white key just to their left.',
          },
          {
            keys: [66],
            text: 'Now find the next group of three black keys. Play the first black key.',
          },
        ],
        takeaway: 'You found C and F♯. The same two groups repeat across the piano.',
      };
    case 'chords':
      return {
        title: 'Build a chord',
        steps: [
          { keys: [60], text: 'Start with middle C.' },
          { keys: [64], text: 'Skip a white key and play E.' },
          { keys: [67], text: 'Skip one more and play G.' },
          { keys: major, text: 'Now play C, E and G together.' },
        ],
        takeaway: 'You built C major by playing every other white key.',
      };
    case 'touch':
      return {
        title: 'Connect two notes',
        steps: [
          { keys: [60], text: 'Rest your right thumb on middle C. Press and hold.' },
          { keys: [62], text: 'Press D with your index finger just before releasing C.' },
          { keys: [line[2]!], text: 'Do it again. Press E just before releasing D.' },
        ],
        takeaway:
          'Listen to where one note ends and the next begins. Aim for one continuous sound.',
      };
    case 'ear':
      return {
        title: 'Sing before you play',
        steps: [
          {
            keys: [60],
            text: 'Listen to the pair. Hum the higher note, then play middle C.',
          },
          { keys: [67], text: 'Keep humming as you reach for the higher note, G.' },
        ],
        takeaway:
          'C to G is a perfect fifth. Try singing that distance from another note.',
      };
    default:
      return {
        title: 'Move just one finger',
        steps: [
          {
            keys: major,
            text: run.preview
              ? 'Tap the three marked keys to build C major.'
              : 'Hold C, E and G together with your right hand.',
          },
          {
            keys: minor,
            text: run.preview
              ? 'C and E stay put. Tap G to lift it, then tap A.'
              : 'Keep C and E down. Lift G and move your little finger to A.',
          },
        ],
        takeaway:
          'C major became A minor. Two shared notes let you change chords with one finger.',
      };
  }
}

export default function Breakthrough({ run, done }: { run: FirstRun; done: () => void }) {
  const [attempt, setAttempt] = useState(0);
  if (lessonFor(run) === 'rhythm')
    return (
      <Challenge
        probe={{ skill: 'rhythm', difficulty: 'gentle' }}
        preview={run.preview}
        done={done}
        finish={done}
        lesson
      />
    );
  return (
    <Guided key={attempt} run={run} done={done} reset={() => setAttempt((n) => n + 1)} />
  );
}

function Guided({
  run,
  done,
  reset,
}: {
  run: FirstRun;
  done: () => void;
  reset: () => void;
}) {
  const [content] = useState(() => lesson(run));
  const [part, setPart] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [help, setHelp] = useState('');
  const index = useRef(0);
  const held = useRef(new Set<number>());
  const finished = part === content.steps.length;
  const step = content.steps[part];
  const kind = lessonFor(run);
  const ear = kind === 'ear';
  const [heard, setHeard] = useState(false);
  const [listening, setListening] = useState(false);
  const timer = useRef<number>(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  function listen() {
    setHeard(false);
    setListening(true);
    const end = session.playSequence([60, 67], 0.6);
    if (end)
      timer.current = window.setTimeout(() => {
        setHeard(true);
        setListening(false);
      }, end.endsAtMs - performance.now());
  }

  function play({ down, pitch }: KeyInput) {
    const current = content.steps[index.current];
    if (!current || (ear && !heard)) return;
    const shape = held.current;
    const chord = current.keys.length > 1;
    if (run.preview && chord) {
      if (!down) return;
      if (shape.has(pitch)) shape.delete(pitch);
      else shape.add(pitch);
      setSelected([...shape]);
    } else if (down) shape.add(pitch);
    else shape.delete(pitch);
    if (
      kind === 'changes' &&
      index.current === 1 &&
      major.some((n) => minor.includes(n) && !shape.has(n))
    ) {
      index.current = 0;
      setPart(0);
      setHelp('Build C major again. This time, keep C and E down as you move G.');
      return;
    }
    if (!chord && !down) return;
    if (!chord && current.keys[0] !== pitch) {
      setHelp('Try the marked key, ' + keyName(current.keys[0]!) + '.');
      return;
    }
    if (
      chord &&
      (shape.size !== current.keys.length || !current.keys.every((n) => shape.has(n)))
    ) {
      const extra = [...shape].find((n) => !current.keys.includes(n));
      setHelp(
        extra !== undefined
          ? run.preview
            ? 'Tap ' + keyName(extra) + ' again to lift it.'
            : 'Lift ' + keyName(extra) + ' and keep the marked notes down.'
          : ''
      );
      return;
    }
    if (
      kind === 'touch' &&
      !run.preview &&
      index.current > 0 &&
      !shape.has(content.steps[index.current - 1]!.keys[0]!)
    ) {
      setHelp(
        'A little gap there. Hold ' +
          keyName(content.steps[index.current - 1]!.keys[0]!) +
          ' until the next key lands.'
      );
      return;
    }
    if (run.preview && chord) session.play(current.keys, 0.85);
    if (run.preview && !chord) shape.clear();
    setHelp('');
    index.current++;
    setPart(index.current);
  }
  return (
    <>
      {!finished && !listening && !selected.length && (
        <Guide
          id={'first/' + kind}
          preview={run.preview}
          cue="Watch the keys move before you try."
          auto={!part}
          help={!!help}
          problem={help && kind !== 'ear' ? { at: part, evidence: help } : undefined}
          build={() => ({
            title: content.title,
            why:
              kind === 'keys'
                ? 'Black keys come in twos and threes. Those groups are landmarks anywhere on the piano.'
                : kind === 'chords'
                  ? 'A chord is a group of notes that sound together. Learn its shape one key at a time.'
                  : kind === 'touch'
                    ? 'You can make two notes sound joined by changing when you release the first key.'
                    : kind === 'ear'
                      ? 'Singing the distance helps you find the next key.'
                      : 'One small move can change the colour of a whole chord.',
            joined: kind === 'touch',
            action: content.takeaway,
            apply: content.takeaway,
            listen: content.steps.at(-1)!.text,
            focus: part || undefined,
            notes: content.steps.flatMap((s, at) =>
              s.keys.map((pitch) => ({
                pitch,
                at,
                duration: kind === 'touch' ? 1.03 : 0.8,
              }))
            ),
            details: content.steps.map((s) => ({ hint: s.text })),
          })}
        />
      )}
      <section className="first-prompt">
        <div className="date-line">
          <Icon name={finished ? 'check' : 'sparkle'} />
          {finished ? 'Take it with you' : 'One small lesson'}
        </div>
        <h1>{finished ? 'There it is' : content.title}</h1>
        <p aria-live="polite">{finished ? content.takeaway : help || step?.text}</p>
        <div className="first-actions">
          {finished ? (
            <button className="primary" onClick={done}>
              See my plan <Icon name="arrow" />
            </button>
          ) : ear ? (
            <button className="primary" onClick={listen} disabled={listening}>
              <Icon name="ear" />{' '}
              {listening ? 'Listen…' : heard ? 'Listen again' : 'Listen'}
            </button>
          ) : (
            <button onClick={() => session.play(step!.keys, 0.8)}>
              <Icon name="sound" /> Hear it
            </button>
          )}
          <button className="plain" onClick={reset}>
            <Icon name="repeat" /> {finished ? 'Play again' : 'Start over'}
          </button>
          {!finished && (
            <button className="plain" onClick={done}>
              Skip lesson
            </button>
          )}
        </div>
      </section>
      <Instrument
        onKey={play}
        preview={run.preview}
        guide={step?.keys}
        selected={selected}
        caption={finished ? 'Complete' : step?.keys.map((n) => keyName(n)).join('  ·  ')}
      />
    </>
  );
}
