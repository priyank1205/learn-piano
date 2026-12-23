import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Turn, type DailyTune, type Result } from '../book/Player.tsx';
import { KNOWN } from '../book/progress.ts';
import { scoreOf } from '../book/notation.ts';
import type { Tune } from '../book/tunes.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import type { WriteStudy } from '../daily/lesson.ts';
import Icon from '../Icon.tsx';
import { barOf } from '../reading/check.ts';
import { timeOf, type Part } from '../reading/music.ts';
import { piece as song } from '../song/catalog.ts';
import { store } from '../store/index.ts';
import { drillFor } from './drills.ts';
import { barsIn, sectionPage, spotFor, wholePage } from './music.ts';
import { pieceUrl } from './pieces/index.ts';
import { pass, passed, speedOf, speeds, type Spot, type TaughtPiece } from './plan.ts';
import {
  stepNames,
  stepsFor,
  WHOLE,
  type SectionProgress,
  type Step,
} from './progress.ts';
import '../book/book.css';
import './lesson.css';

/** One section of a piece, or all of it: hard spots, hands, then the beat. */
export default function Lesson({
  piece,
  progress,
  preview,
  setPreview,
  visitRef,
  daily,
  after,
}: {
  piece: TaughtPiece;
  progress: SectionProgress;
  preview: boolean;
  setPreview: (preview: boolean) => void;
  visitRef?: { current: string | undefined };
  daily?: DailyTune;
  /** What to offer once it’s passed. */
  after: ReactNode;
}) {
  const { section } = progress;
  const { id, tempo } = piece;
  const spots = section?.spots ?? [];
  const steps = stepsFor(section);
  const drills = spots.flatMap((s, i) => s.drills.map((_, j) => [i, j] as const));
  const drillKey = (i: number, j: number) => spots[i]!.id + '/' + j;
  const [step, go] = useState<Step>(progress.next);
  const [at, choose] = useState<readonly [number, number]>(
    () => drills.find(([i, j]) => !progress.drills.has(drillKey(i, j))) ?? [0, 0]
  );
  const [bar, focus] = useState<number>();
  const [speed, setSpeed] = useState(progress.clean ? 2 : 0);
  const [turns, again] = useState(0);
  // Work on screen counts for this visit, though nothing is saved.
  const [seen, see] = useState<ReadonlySet<string>>(new Set());
  const [takes, addTake] = useState(0);
  const [failed, retry] = useState<Parameters<WriteStudy>>();
  const clean = Math.max(progress.clean, takes);

  const drilling = step === 'spots';
  const spot = drilling ? spots[at[0]]! : undefined;
  const drill = useMemo(
    () => (spot ? drillFor(piece, spot.drills[at[1]]!) : undefined),
    [piece, spot, at]
  );
  const drillDone = (i: number, j: number) =>
    progress.drills.has(drillKey(i, j)) || seen.has(drillKey(i, j));
  const spotDone = (s: Spot, i: number) => s.drills.every((_, j) => drillDone(i, j));
  const stepDone = (s: Step) =>
    s === 'beat'
      ? clean >= pass.takes
      : progress.done.has(s) || (s === 'spots' ? spots.every(spotDone) : seen.has(s));

  const full = useMemo(
    () =>
      section ? sectionPage(piece, section) : wholePage(piece, song(piece.id).title),
    [piece, section]
  );
  const page = useMemo(() => {
    const shown = drill?.page ?? full;
    return section?.key ? { ...shown, key: section.key } : shown;
  }, [drill, full, section]);
  const first = full.first!;
  const part: Part =
    drill?.part ?? (step === 'beat' || drilling ? 'both' : (step as Part));
  const timed = drill?.timed ?? step === 'beat';
  const bpm = drill?.bpm ?? speedOf(tempo, speed);
  const whole = step === 'beat' && bar === undefined;
  const time = timeOf(page).join('/');
  const tune = useMemo(
    () => ({
      id: ['piece', id, section?.id ?? WHOLE, drill ? at.join('.') : ''].join('/'),
      title: drill?.name ?? section?.title ?? song(id).title,
      meter: time as Tune['meter'],
      bpm: drill?.bpm ?? tempo,
      idea: section?.look ?? piece.intro,
      tip: drill?.how ?? '',
      key: '',
      chords: '',
    }),
    [id, section, drill, at, time, tempo, piece]
  );

  function move(
    to: Step,
    options: { at?: readonly [number, number]; bar?: number; speed?: number } = {}
  ) {
    go(to);
    choose(options.at ?? at);
    focus(options.bar);
    setSpeed(options.speed ?? speed);
    again(turns + 1);
  }
  useEffect(() => {
    if (turns) document.querySelector('.tune-head')?.scrollIntoView({ block: 'start' });
  }, [step, turns]);
  const good = ({ feedback: f }: Pick<Result, 'feedback'>) =>
    // Slow practice only helps when it is right, so the marks never drop.
    timed
      ? f.accuracy >= (drilling ? 0.9 : pass.accuracy) && (f.pulse ?? 0) >= pass.pulse
      : f.accuracy >= KNOWN;

  async function save(...data: Parameters<WriteStudy>) {
    retry(undefined);
    daily?.saving(true);
    try {
      if (daily) {
        await daily.write(...data);
        daily.record(data[0].result);
      } else {
        const visit = await store.saveStudy(...data, visitRef?.current);
        if (visitRef) visitRef.current = visit;
      }
    } catch {
      retry(data);
    } finally {
      daily?.saving(false);
    }
  }
  function record(turn: Omit<Result, 'pass'>): Result {
    const { accuracy, pulse, trouble } = turn.feedback;
    if (turn.silent) return { ...turn, pass: false };
    const ok = whole && passed(turn.feedback, speed);
    const ready = good(turn);
    if (ok) addTake(clean + 1);
    if (ready && bar === undefined)
      see(new Set(seen).add(drilling ? drillKey(at[0], at[1]) : step));
    if (preview) daily?.record(ready ? 'practice' : 'retry');
    else {
      const attempt: StudyAttempt = {
        key: ['piece', id, section?.id ?? WHOLE].join('/'),
        ts: Date.now(),
        ms: turn.ms,
        mode: timed ? 'timed' : 'guided',
        bpm: timed ? bpm : undefined,
        result: ok ? 'pass' : whole && !ready ? 'retry' : 'practice',
        trouble,
        piece: {
          id,
          section: section?.id ?? WHOLE,
          step,
          drill: drilling ? drillKey(at[0], at[1]) : undefined,
          bar: bar === undefined ? undefined : bar + first,
          accuracy,
          pulse,
          good: ready,
        },
      };
      void save(attempt, turn.events, turn.origin);
    }
    return { ...turn, pass: ok };
  }
  const slipIn = ({ feedback: { trouble } }: Result) =>
    trouble === undefined ? undefined : barOf(scoreOf(page, 'both'), trouble) + first;

  function say(result: Result): string[] {
    const { feedback: f, silent } = result;
    if (silent) return ['Nothing came through', 'Check the cable, then try again.'];
    if (drilling)
      return good(result)
        ? [
            'That’s it',
            !f.clear
              ? f.cue
              : timed
                ? 'Right notes, right on the beat.'
                : 'Every note right.',
          ]
        : ['Once more, slower in your head', f.cue];
    if (!whole) return good(result) ? ['You have it', f.cue] : ['Getting there', f.cue];
    const unsaved = preview ? 'Play it on your keyboard to save it. ' : '';
    if (result.pass)
      return clean >= pass.takes
        ? [
            section ? 'Section passed' : 'Piece passed',
            unsaved +
              (section
                ? 'Two clean takes.'
                : 'Two clean takes. It comes back in a few days, to check it held.'),
          ]
        : [
            'A clean take',
            unsaved +
              'One more like that and ' +
              (section ? 'this section' : 'the piece') +
              ' is passed.',
          ];
    if (good(result) && speed < 2)
      return ['Steady at ' + bpm, 'Try the next speed. ' + f.cue];
    return [
      f.accuracy < pass.accuracy ? 'The notes slipped' : 'Right notes, loose beat',
      f.cue,
    ];
  }

  const replay = (label: string, primary = false) => (
    <button className={primary ? 'primary' : ''} onClick={() => again(turns + 1)}>
      <Icon name="repeat" size={16} /> {label}
    </button>
  );
  const forward = (label: string, act: () => void, primary: boolean) => (
    <button className={primary ? 'primary' : ''} onClick={act}>
      {label} <Icon name="arrow" size={16} />
    </button>
  );
  function next(result: Result): ReactNode {
    const ready = good(result);
    if (result.silent) return replay('Try again', true);
    if (drilling) {
      const now = drills.findIndex(([i, j]) => i === at[0] && j === at[1]);
      const following = drills[now + 1];
      const title = following
        ? following[0] === at[0]
          ? drillFor(piece, spots[following[0]]!.drills[following[1]]!).name
          : 'Next spot'
        : 'Right hand';
      const on = forward(
        title,
        () => (following ? move('spots', { at: following }) : move('treble')),
        ready
      );
      return (
        <>
          {!ready && replay('Again', true)}
          {on}
          {ready && replay('Again')}
        </>
      );
    }
    if (bar !== undefined)
      return (
        <>
          {forward(
            section ? 'Back to the section' : 'Back to the piece',
            () => move('beat'),
            ready
          )}
          {replay('Same bar again', !ready)}
        </>
      );
    if (step !== 'beat') {
      const to = steps[steps.indexOf(step) + 1]!;
      return (
        <>
          {!ready && replay('Play it again', true)}
          {forward(stepNames[to], () => move(to), ready)}
          {ready && replay('Again')}
        </>
      );
    }
    if (result.pass)
      return clean >= pass.takes ? (
        <>
          {after}
          {replay('Play it again')}
        </>
      ) : (
        replay('One more clean take', true)
      );
    if (ready && speed < 2)
      return (
        <>
          {forward(
            'Try ' + speedOf(tempo, speed + 1) + ' bpm',
            () => move('beat', { speed: speed + 1 }),
            true
          )}
          {replay('Same speed')}
        </>
      );
    // A slip goes back to the exercise written for that bar.
    const slip = slipIn(result);
    const home = section ?? piece.sections.find((s) => slip! >= s.from && slip! <= s.to);
    const source = home?.same ? piece.sections.find((s) => s.id === home.same) : home;
    const cure =
      slip === undefined || !source || home?.same ? undefined : spotFor(source, slip);
    return (
      <>
        {cure &&
          section &&
          forward(
            'Fix it · ' + cure.title,
            () => move('spots', { at: [spots.indexOf(cure), 0] }),
            true
          )}
        {slip !== undefined && slip > 0 && (
          <button
            className={cure && section ? '' : 'primary'}
            onClick={() => move('beat', { bar: slip - first, speed: 0 })}
          >
            Only bar {slip}
          </button>
        )}
        {!section && !daily && source && (
          <a className="action" href={pieceUrl(id, source.id)}>
            Go over {source.title}
          </a>
        )}
        {replay('Play it again')}
        {speed > 0 && (
          <button onClick={() => move('beat', { speed: speed - 1 })}>Slower</button>
        )}
      </>
    );
  }

  return (
    <>
      <div className="read-head tune-head">
        <h1>{section?.title ?? song(id).title}</h1>
        <ol className="tune-steps" aria-label="Steps">
          {steps.map((s, i) => (
            <li key={s}>
              <button
                aria-current={s === step ? 'step' : undefined}
                data-done={stepDone(s)}
                onClick={() => move(s)}
              >
                <span>{stepDone(s) ? <Icon name="check" size={13} /> : i + 1}</span>
                <b>{stepNames[s]}</b>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div className="piece-work" data-spots={drilling}>
        {spot && drill ? (
          <div className="piece-side">
            {section!.look && <p className="read-tip">{section!.look}</p>}
            <div className="piece-spots" data-count={spots.length}>
              {spots.map((s, i) => (
                <button
                  key={s.id}
                  aria-pressed={i === at[0]}
                  onClick={() => move('spots', { at: [i, 0] })}
                >
                  <small>{barsIn(s.bars)}</small>
                  <strong>{s.title}</strong>
                  {spotDone(s, i) && <Icon name="check" size={15} />}
                </button>
              ))}
            </div>
            <div className="piece-why">
              <p>{spot.why}</p>
              <div>
                {spot.drills.map((d, j) => (
                  <button
                    key={j}
                    aria-pressed={j === at[1]}
                    onClick={() => move('spots', { at: [at[0], j] })}
                  >
                    {drillDone(at[0], j) ? (
                      <Icon name="check" size={14} />
                    ) : (
                      <span>{j + 1}</span>
                    )}
                    {typeof d === 'string' ? drillFor(piece, d).name : d.name}
                  </button>
                ))}
              </div>
              <p className="piece-how">{drill.how}</p>
            </div>
          </div>
        ) : (
          <p className="read-tip">
            {step !== 'beat'
              ? 'No rush. The music waits for each note. Follow the finger numbers.'
              : bar !== undefined
                ? 'Just this bar, slowly. Then put it back.'
                : 'To pass: 97% of the notes right and 85% on the beat, at ' +
                  speedOf(tempo, 2) +
                  ' bpm, twice.'}
          </p>
        )}
        {whole && (
          <div className="tune-tools">
            <div className="segmented" role="group" aria-label="Speed">
              {speeds.map((s, i) => (
                <button
                  key={s.name}
                  className={i === speed ? 'active' : ''}
                  aria-pressed={i === speed}
                  onClick={() => move('beat', { speed: i })}
                >
                  {s.name} · {speedOf(tempo, i)}
                </button>
              ))}
            </div>
            <small>
              {Math.min(clean, pass.takes)} of {pass.takes} clean takes
            </small>
          </div>
        )}
        <div className="piece-turn">
          <Turn
            key={[step, at.join(), bar, speed, turns, preview].join()}
            tune={tune}
            page={page}
            part={part}
            bar={bar}
            bpm={bpm}
            timed={timed}
            preview={preview}
            daily={!!daily}
            band={false}
            startLit={!timed}
            exercise={page.first === undefined}
            setPreview={setPreview}
            done={record}
            next={next}
            say={say}
          />
        </div>
      </div>
      {failed && (
        <p role="alert">
          That take wasn’t saved.{' '}
          <button onClick={() => void save(...failed)}>Save it again</button>
        </p>
      )}
    </>
  );
}
