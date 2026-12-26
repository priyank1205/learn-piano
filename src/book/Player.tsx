import { slips } from '../teaching/diagnosis.ts';
import { easier, faster } from '../teaching/pace.ts';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { names } from '../curriculum/patterns.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import type { WriteStudy } from '../daily/lesson.ts';
import TakePlayer from '../daily/TakePlayer.tsx';
import Keyboard from '../ear/Keyboard.tsx';
import Icon from '../Icon.tsx';
import LeanNote from '../keyboard/LeanNote.tsx';
import { barOf } from '../reading/check.ts';
import { example, type Page, type Part } from '../reading/music.ts';
import Sheet from '../reading/Sheet.tsx';
import { store } from '../store/index.ts';
import { Guide } from '../teaching/Classroom.tsx';
import { correction } from '../teaching/lesson.ts';
import '../reading/reading.css';
import './book.css';
import { fingersAt, tuneLesson } from './lesson.ts';
import { backing, pageOf, scoreOf } from './notation.ts';
import {
  KNOWN,
  paces,
  passes,
  stepNames,
  tempoAt,
  wholePart,
  type Step,
  type TuneProgress,
} from './progress.ts';
import type { Tune } from './tunes.ts';
import { useTurn, type Turn as Played } from './useTurn.ts';

const pct = (n: number) => Math.round(n * 100) + '%';
const handNames: Record<Part, string> = {
  treble: 'Right hand',
  bass: 'Left hand',
  both: 'Both hands',
};

export interface Result extends Played {
  pass: boolean;
}
interface TurnProps {
  tune: Omit<Tune, 'from' | 'lesson'>;
  page: Page;
  part: Part;
  bar?: number;
  bpm: number;
  timed: boolean;
  preview: boolean;
  daily: boolean;
  band: boolean;
  startLit: boolean;
  /** Written for practice, so its bars aren’t bars of the piece. */
  exercise?: boolean;
  setPreview: (preview: boolean) => void;
  done: (turn: Played) => Result;
  next: (result: Result) => ReactNode;
  /** What to call the result, when a passed tune isn’t the point. */
  say?: (result: Result) => string[];
}

function verdict(
  { feedback: f, silent, pass }: Result,
  { tune, bpm, timed, preview }: Pick<TurnProps, 'tune' | 'bpm' | 'timed' | 'preview'>
) {
  if (silent) return ['Nothing came through', 'Check the cable, then try again.'];
  if (!timed)
    return f.accuracy === 1
      ? ['Every note, first time', 'Your fingers know the way.']
      : [f.accuracy >= KNOWN ? 'You have the notes' : 'Getting there', f.cue];
  if (pass && preview)
    return ['That would pass', 'Play it on your keyboard to save it. ' + f.cue];
  if (pass) return [bpm >= tune.bpm ? 'Passed at full speed' : 'Tune passed', f.cue];
  if (f.skippedBar) return ['One bar to revisit', f.cue];
  if (f.accuracy >= 0.9 && (f.pulse ?? 0) >= 0.85)
    return ['Steady', 'Clean at ' + bpm + ' bpm. Try it a little faster.'];
  return [
    f.accuracy < 0.9 ? 'Look at the notes again' : 'Right notes, loose beat',
    f.cue,
  ];
}

export function Turn(props: TurnProps) {
  const { tune, page, part, bar, bpm, timed, preview, daily } = props;
  const score = useMemo(() => scoreOf(page, part, bar), [page, part, bar]);
  const band = useMemo(
    () => (props.band && bar === undefined ? backing(tune, page, bpm) : undefined),
    [props.band, bar, tune, page, bpm]
  );
  const [lit, light] = useState(props.startLit);
  const [result, report] = useState<Result>();
  const turn = useTurn(score, bpm, timed, preview, band, lit, (t) =>
    report(props.done(t))
  );
  const desk = useRef<HTMLDivElement>(null);
  const moving = turn.taking || turn.listening;
  useEffect(() => {
    if (moving) desk.current?.scrollIntoView({ block: 'nearest' });
  }, [moving]);

  const range = useMemo((): [number, number] => {
    const keys = scoreOf(page).sounds.map((n) => n.pitch);
    return [Math.min(...keys), Math.max(...keys)];
  }, [page]);
  const first = page.first ?? 1;
  const step = score.steps[turn.cursor]!;
  const waiting = timed && !moving;
  const at = result || waiting || turn.count ? undefined : step.at;
  const place = result || waiting ? score.start : barOf(score, turn.cursor);
  const show = !result && !waiting && (lit || turn.wrong !== undefined || turn.listening);
  const guide =
    show && !turn.taking ? step.keys.filter((k) => !turn.selected.includes(k)) : [];
  const finger = fingersAt(score, step.at);
  const [title, detail] = result
    ? (props.say ?? ((r) => verdict(r, props)))(result)
    : turn.busy
      ? ['Preparing the piano…', '']
      : turn.count
        ? [String(turn.count), 'Get your fingers over the first notes.']
        : turn.taking
          ? ['Keep going', 'Play through any slip. Land the next beat.']
          : turn.listening
            ? ['Listen', 'Follow the notes as they sound.']
            : timed
              ? [
                  page.meter + ' clicks, then play',
                  bpm + ' bpm' + (bpm < tune.bpm ? ' · Full speed is ' + tune.bpm : ''),
                ]
              : turn.wrong !== undefined
                ? ['Try this key', correction(turn.wrong, step.keys, score.study)]
                : [
                    lit
                      ? 'Play ' + names(step.keys, score.study)
                      : 'Play the marked note',
                    finger ??
                      (turn.started
                        ? turn.cursor + 1 + ' of ' + score.steps.length
                        : 'The music waits for you'),
                  ];
  const metrics = result && !result.silent && (
    <div className="read-metrics">
      <span>{pct(result.feedback.accuracy)} right notes</span>
      {result.feedback.pulse !== undefined && (
        <span>{pct(result.feedback.pulse)} on the beat</span>
      )}
    </div>
  );
  return (
    <>
      {!timed && !result && (
        <Guide
          id={'tune/' + tune.id + '/' + part}
          preview={preview}
          help={turn.wrong !== undefined}
          problem={
            turn.wrong !== undefined
              ? { at: turn.cursor, played: [turn.wrong] }
              : undefined
          }
          auto={!turn.started}
          cue={
            turn.wrong !== undefined
              ? 'Hear this change, then play it slowly.'
              : tune.id === 'up-the-stairs' && !turn.started
                ? 'Rest both feet. Put your right thumb on middle C, just left of two black keys.'
                : tune.tip
          }
          before={turn.suspend}
          after={turn.resume}
          build={() =>
            tuneLesson(tune, score, bpm, turn.started ? turn.cursor : undefined)
          }
        />
      )}
      <div className="read-desk" ref={desk}>
        <div className="read-paper">
          <div className="read-caption">
            <span>{handNames[part]}</span>
            <span>
              {page.key} · {tune.meter}
            </span>
            <span>
              {bar !== undefined
                ? 'Bar ' + (bar + first) + ' on its own'
                : page.first === undefined
                  ? (props.exercise ? 'Exercise · bar ' : 'Bar ') +
                    (place + 1) +
                    ' of ' +
                    page.level.bars
                  : place + first
                    ? 'Bar ' + (place + first)
                    : 'Pickup'}
            </span>
          </div>
          <Sheet score={score} bar={place} active={at} />
          <div
            className="read-track"
            style={{
              width: result
                ? '100%'
                : turn.taking
                  ? Math.max(0, Math.min(100, (100 * turn.beat) / score.study.beats)) +
                    '%'
                  : (timed ? 0 : (100 * turn.cursor) / score.steps.length) + '%',
            }}
          />
        </div>
        <div className="read-coach tune-coach">
          <div
            role="status"
            className={turn.wrong !== undefined && !timed ? 'read-wrong' : ''}
          >
            <strong>{title}</strong>
            <span>{detail}</span>
            {metrics}
          </div>
          <div className="read-buttons">
            {result ? (
              props.next(result)
            ) : turn.taking ? (
              <button onClick={turn.halt}>Stop</button>
            ) : (
              <>
                {timed && !turn.listening && (
                  <button
                    className="primary"
                    disabled={turn.busy}
                    onClick={() => void turn.begin()}
                  >
                    <Icon name="play" size={16} /> Start the count-in
                  </button>
                )}
                <button disabled={turn.busy} onClick={() => void turn.listen()}>
                  <Icon name={turn.listening ? 'pause' : 'sound'} size={17} />
                  {turn.listening ? 'Stop' : 'Listen'}
                </button>
                {!timed && !turn.listening && (
                  <button aria-pressed={lit} onClick={() => light(!lit)}>
                    {lit ? 'Hide keys' : 'Show keys'}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
      {turn.error && <p role="alert">{turn.error}</p>}
      {!preview && <LeanNote ms={result?.feedback.lean} />}
      {result && !result.silent && result.feedback.trouble !== undefined && (
        <Guide
          id={'tune/' + tune.id + '/' + part}
          auto={false}
          preview={preview}
          cue="Take this change apart, then try it in the music."
          problem={
            result.feedback.problem ??
            slips(score.steps, result.take.notes, turn.targets) ?? {
              at: result.feedback.trouble,
            }
          }
          build={() => tuneLesson(tune, score, bpm, result.feedback.trouble)}
        />
      )}
      {result && timed && !result.silent && (
        <TakePlayer
          latest={result.take}
          latestLabel={{ title: 'Your take' }}
          example={{ label: 'Hear the tune', notes: example(score, bpm) }}
        />
      )}
      {!(result && timed) && (
        <Keyboard
          preview={preview}
          play={turn.play}
          range={range}
          guide={guide}
          selected={turn.selected}
          disabled={moving}
          fixed={daily}
          connect={() => props.setPreview(!preview)}
          caption={
            preview
              ? 'Screen · Unsaved'
              : turn.taking
                ? 'MIDI · Recording'
                : 'MIDI · Listening'
          }
          noteLabelsOnly
        />
      )}
    </>
  );
}

export interface DailyTune {
  write: WriteStudy;
  record: (outcome: 'practice' | 'retry' | 'pass') => void;
  saving: (saving: boolean) => void;
}

/** A whole tune, one step at a time. Every step stays open, so a tune that is
 * already familiar can go straight to the beat. */
export default function Player({
  tune,
  progress,
  preview,
  setPreview,
  visitRef,
  daily,
  after,
}: {
  tune: Tune;
  progress: TuneProgress;
  preview: boolean;
  setPreview: (preview: boolean) => void;
  visitRef?: { current: string | undefined };
  daily?: DailyTune;
  /** What to offer once the tune is passed. */
  after: ReactNode;
}) {
  const page = useMemo(() => pageOf(tune), [tune]);
  const { steps } = progress;
  const [step, go] = useState<Step>(progress.next);
  // Steps finished on screen count for this visit, though nothing is saved.
  const [learned, learn] = useState<readonly Step[]>([]);
  const [bpm, setTempo] = useState(progress.startBpm);
  const [bar, focus] = useState<number>();
  const [band, setBand] = useState(true);
  const [turns, again] = useState(0);
  const [failed, retry] = useState<Parameters<WriteStudy>>();
  const solo = page.staves.length === 1;
  const timed = step === 'beat' && bar === undefined;
  const part: Part = step === 'beat' ? wholePart(tune) : step;
  const finished = (s: Step) => progress.done.includes(s) || learned.includes(s);

  function move(to: Step, atBar?: number, speed = bpm) {
    go(to);
    focus(atBar);
    setTempo(speed);
    again(turns + 1);
  }
  async function save(...data: Parameters<WriteStudy>) {
    retry(undefined);
    daily?.saving(true);
    try {
      if (daily) {
        await daily.write(...data);
        daily.record(data[0].result);
      } else {
        const id = await store.saveStudy(...data, visitRef?.current);
        if (visitRef) visitRef.current = id;
      }
    } catch {
      retry(data);
    } finally {
      daily?.saving(false);
    }
  }
  function done(turn: Played): Result {
    const { accuracy, pulse, trouble } = turn.feedback;
    const pass =
      !turn.silent &&
      passes(tune, {
        part,
        bar,
        accuracy,
        pulse,
        skippedBar: turn.feedback.skippedBar,
        bpm: timed ? bpm : 0,
      });
    const enough = timed ? pass : accuracy >= KNOWN;
    if (enough && bar === undefined) learn([...learned, step]);
    if (preview) daily?.record(enough ? 'practice' : 'retry');
    if (!preview && !turn.silent) {
      const attempt: StudyAttempt = {
        key: 'tune/' + tune.id,
        ts: Date.now(),
        ms: turn.ms,
        mode: timed ? 'timed' : 'guided',
        bpm: timed ? bpm : undefined,
        // Slow and single-hand work is practice. Only a full take can miss.
        result: pass
          ? 'pass'
          : timed && (turn.feedback.skippedBar || accuracy < 0.9 || (pulse ?? 0) < 0.85)
            ? 'retry'
            : 'practice',
        trouble,
        tune: { id: tune.id, part, bar, accuracy, pulse },
      };
      void save(attempt, turn.events, turn.origin);
    }
    return { ...turn, pass };
  }

  const replay = (label: string, primary = false) => (
    <button className={primary ? 'primary' : ''} onClick={() => again(turns + 1)}>
      <Icon name="repeat" size={16} /> {label}
    </button>
  );
  function next(result: Result): ReactNode {
    const { feedback: f, silent, pass } = result;
    if (silent) return replay('Try again', true);
    if (bar !== undefined)
      return (
        <>
          <button
            className="primary"
            onClick={() => move('beat', undefined, easier(bpm))}
          >
            Back to the whole tune <Icon name="arrow" size={16} />
          </button>
          {replay('Same bar again')}
        </>
      );
    if (!timed) {
      const following = steps[steps.indexOf(step) + 1]!;
      const ready = f.accuracy >= KNOWN;
      const on = (
        <button className={ready ? 'primary' : ''} onClick={() => move(following)}>
          {following === 'beat' ? 'Play it with the beat' : stepNames[following]}{' '}
          <Icon name="arrow" size={16} />
        </button>
      );
      return ready ? (
        <>
          {on}
          {replay('Again')}
        </>
      ) : (
        <>
          {replay('Play it again', true)}
          {on}
        </>
      );
    }
    const clean = !f.skippedBar && f.accuracy >= 0.9 && (f.pulse ?? 0) >= 0.85;
    const target = faster(bpm, pass ? tune.bpm : tempoAt(tune, 1));
    const quicker = clean && target > bpm && (
      <button
        className={pass ? '' : 'primary'}
        onClick={() => move('beat', undefined, target)}
      >
        Try {target} bpm
      </button>
    );
    if (pass)
      return (
        <>
          {after}
          {quicker || replay('Play it again')}
        </>
      );
    if (clean)
      return (
        <>
          {quicker}
          {replay('Same speed')}
        </>
      );
    const spot =
      f.trouble === undefined ? undefined : barOf(scoreOf(page, part), f.trouble);
    return (
      <>
        {spot !== undefined && (
          <button className="primary" onClick={() => move('beat', spot)}>
            Practise bar {spot + 1}
          </button>
        )}
        {replay('Play it again', spot === undefined)}
        {bpm > 24 && (
          <button onClick={() => move('beat', undefined, easier(bpm))}>
            Slower · {easier(bpm)} bpm
          </button>
        )}
      </>
    );
  }

  return (
    <>
      <div className="read-head tune-head">
        <div>
          <small>{tune.from}</small>
          <h1>{tune.title}</h1>
        </div>
        <ol className="tune-steps" aria-label="Steps">
          {steps.map((s, i) => (
            <li key={s}>
              <button
                aria-current={s === step ? 'step' : undefined}
                data-done={finished(s)}
                onClick={() => move(s, undefined)}
              >
                <span>{finished(s) ? <Icon name="check" size={13} /> : i + 1}</span>
                {stepNames[s]}
              </button>
            </li>
          ))}
        </ol>
      </div>
      <p className="read-tip">
        {bar !== undefined
          ? 'Just this bar, slowly. Play it until it feels easy, then put it back in the tune.'
          : step === 'beat'
            ? tune.tip
            : tune.idea}
      </p>
      {timed && (
        <div className="tune-tools">
          <div className="segmented" role="group" aria-label="Speed">
            {paces.map((p, i) => (
              <button
                key={p.name}
                className={tempoAt(tune, i) === bpm ? 'active' : ''}
                aria-pressed={tempoAt(tune, i) === bpm}
                onClick={() => move('beat', undefined, tempoAt(tune, i))}
              >
                {p.name} · {tempoAt(tune, i)}
              </button>
            ))}
          </div>
          {solo && (
            <button
              aria-pressed={band}
              onClick={() => {
                setBand(!band);
                again(turns + 1);
              }}
            >
              <Icon name={band ? 'sound' : 'mute'} size={16} />
              {band ? 'Piano plays along' : 'Click only'}
            </button>
          )}
        </div>
      )}
      <Turn
        key={[tune.id, step, bar, bpm, turns, preview].join()}
        tune={tune}
        page={page}
        part={part}
        bar={bar}
        bpm={bpm}
        timed={timed}
        preview={preview}
        daily={!!daily}
        band={solo && band && step === 'beat'}
        startLit={!finished(step) || bar !== undefined}
        setPreview={setPreview}
        done={done}
        next={next}
      />
      {failed && (
        <p role="alert">
          That take couldn’t be saved.{' '}
          <button onClick={() => void save(...failed)}>Try saving again</button>
        </p>
      )}
    </>
  );
}
