import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react';
import { useAudioTick } from '../audio/index.ts';
import Prepare from './Prepare.tsx';
import Practice from './Practice.tsx';
import TakePlayer from '../daily/TakePlayer.tsx';
import Keyboard from '../ear/Keyboard.tsx';
import type { Exercise } from '../ear/music.ts';
import Icon from '../Icon.tsx';
import { useMidiState } from '../midi.ts';
import { example } from '../reading/music.ts';
import Sheet from '../reading/Sheet.tsx';
import { store, useProgressStore } from '../store/index.ts';
import { sample } from '../technique/music.ts';
import { average, markTimed, recordOf, type Marks } from './check.ts';
import {
  draw,
  type EarTask,
  type ScoreTask,
  type Task,
  type TechniqueTask,
} from './draw.ts';
import {
  meets,
  paperNames,
  passMarks,
  type ExamAttempt,
  type Standing,
  type Paper as Kind,
} from './plan.ts';
import { useRound, useTake, type Played } from './useStage.ts';

const pct = (n: number) => Math.round(n * 100) + '%';
const clock = (seconds: number) =>
  Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');

/** Reading time runs down on its own. It is not musical time, so a plain
 * deadline checked by the display clock is enough. */
function useCountdown(seconds: number, active: boolean, done: () => void) {
  const [end] = useState(() => performance.now() + seconds * 1000);
  const tick = useAudioTick(active, 200);
  const left = Math.max(0, Math.ceil((end - (tick || end - seconds * 1000)) / 1000));
  const finish = useEffectEvent(done);
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => finish(), Math.max(0, end - performance.now()));
    return () => window.clearTimeout(timer);
  }, [active, end]);
  return left;
}

type Marked = Played & { marks: Marks };
type StageProps = {
  preview: boolean;
  setPreview: (preview: boolean) => void;
  done: (played: Marked[]) => void;
  stopped: () => void;
};

function Timed({
  task,
  preview,
  setPreview,
  done,
  stopped,
}: StageProps & { task: TechniqueTask | ScoreTask }) {
  const { study, bpm } = task;
  const score = task.paper === 'technique' ? undefined : task.score;
  const seconds = task.paper === 'technique' ? 0 : task.seconds;
  const [studying, study_] = useState(seconds > 0);
  const take = useTake(
    study,
    bpm,
    preview,
    (p) =>
      done([
        {
          ...p,
          marks: markTimed(study, 'exam', bpm, p.origin, p.events, store.settings),
        },
      ]),
    stopped
  );
  const left = useCountdown(seconds, studying && !take.running, () => study_(false));
  const keys = study.steps.flatMap((s) => s.keys);
  const range: [number, number] = [Math.min(...keys), Math.max(...keys)];
  const desk = useRef<HTMLElement>(null);
  useEffect(() => {
    if (take.running) desk.current?.scrollIntoView({ block: 'nearest' });
  }, [take.running]);
  const bar = score
    ? Math.max(0, Math.min(score.bars - 1, Math.floor(take.beat / study.meter)))
    : 0;
  return (
    <>
      <section className="read-desk" ref={desk}>
        {score ? (
          <div className="read-paper">
            <div className="read-caption">
              <span>{score.page.key}</span>
              <span>{bpm} bpm</span>
            </div>
            <Sheet score={score} bar={bar} whole={!take.running} />
          </div>
        ) : (
          <div className="ex-title">
            <strong>{task.title}</strong>
            <span>
              {task.detail} · {bpm} bpm
            </span>
            {'spelled' in task && task.spelled && <span>{task.spelled}</span>}
          </div>
        )}
        <div className="read-coach">
          <div aria-live="polite">
            <strong>
              {take.count
                ? take.count
                : take.running
                  ? 'Keep going'
                  : studying
                    ? clock(left)
                    : 'Ready'}
            </strong>
            <span>
              {take.running
                ? 'Play through any slip. Landing the next beat matters more.'
                : studying
                  ? task.paper === 'piece'
                    ? 'Try any part of it on the piano. Then play it once.'
                    : 'Look for the key, the first notes and the widest jump.'
                  : 'One take. The count-in is ' + study.meter + ' beats.'}
            </span>
          </div>
          <div className="read-buttons">
            {take.running ? (
              <button onClick={take.halt}>Stop</button>
            ) : (
              <button
                className="primary"
                disabled={take.busy}
                onClick={() => void take.begin()}
              >
                <Icon name="play" size={16} /> Start the count-in
              </button>
            )}
          </div>
        </div>
      </section>
      {take.error && <p role="alert">{take.error}</p>}
      <Keyboard
        preview={preview}
        play={take.play}
        range={range}
        disabled={take.running}
        connect={() => setPreview(!preview)}
        caption={preview ? 'Screen · Unsaved' : 'MIDI · Recording this take'}
        noteLabelsOnly
      />
    </>
  );
}

function Round({
  exercise,
  number,
  total,
  preview,
  setPreview,
  done,
  stopped,
}: Omit<StageProps, 'done'> & {
  exercise: Exercise;
  number: number;
  total: number;
  done: (played: Marked) => void;
}) {
  const round = useRound(exercise, preview, done, stopped);
  const { item, steps } = exercise;
  return (
    <>
      <section className="read-desk">
        <div className="ex-title">
          <strong>{item.anchor}</strong>
          <span>{item.lesson.cue}</span>
          <div className="ex-dots" aria-hidden="true">
            {steps.map((s, i) => (
              <i key={s.at} data-done={round.listens > 0 && i < round.cursor} />
            ))}
          </div>
        </div>
        <div className="read-coach">
          <div aria-live="polite">
            <strong>
              {round.count
                ? round.count
                : round.testing
                  ? 'Your turn'
                  : round.listening
                    ? 'Listen'
                    : total > 1
                      ? 'Round ' + number + ' of ' + total
                      : 'One round'}
            </strong>
            <span>
              {!round.listens
                ? 'Up to ' + item.lesson.limit + ' listens. Nothing lights up.'
                : round.wrong
                  ? 'Not that one. Find it and carry on.'
                  : round.timed
                    ? 'Start the count-in when you have it. ' +
                      round.left +
                      ' left to hear.'
                    : 'Play what you heard. ' + round.left + ' left to hear.'}
            </span>
          </div>
          <div className="read-buttons">
            <button
              className={round.listens ? '' : 'primary'}
              disabled={!round.left || round.listening || round.testing || round.busy}
              onClick={() => void round.listen()}
            >
              <Icon name="sound" size={16} /> {round.listens ? 'Hear it again' : 'Listen'}
            </button>
            {round.timed && round.listens > 0 && !round.testing && (
              <button
                className="primary"
                disabled={round.listening || round.busy}
                onClick={() => void round.begin()}
              >
                <Icon name="play" size={16} /> Start the count-in
              </button>
            )}
            {round.testing && <button onClick={round.halt}>Stop</button>}
          </div>
        </div>
      </section>
      {round.error && <p role="alert">{round.error}</p>}
      <Keyboard
        preview={preview}
        play={round.play}
        range={item.range}
        selected={preview ? round.selected : undefined}
        disabled={round.listens > 0}
        connect={() => setPreview(!preview)}
        noteLabelsOnly
      />
    </>
  );
}

function Ear({ task, done, ...props }: StageProps & { task: EarTask }) {
  const [played, add] = useState<Marked[]>([]);
  return (
    <Round
      key={played.length}
      {...props}
      exercise={task.rounds[played.length]!}
      number={played.length + 1}
      total={task.rounds.length}
      done={(p) => {
        const all = [...played, p];
        if (all.length === task.rounds.length) done(all);
        else add(all);
      }}
    />
  );
}

interface Report {
  marks: Marks;
  attempt: ExamAttempt;
  silent: boolean;
}
type Pending = { attempt: ExamAttempt; events: Played['events']; origin: number };

function Result({
  task,
  report,
  preview,
  saving,
  failed,
  save,
  next,
}: {
  task: Task;
  report: Report;
  preview: boolean;
  saving: boolean;
  failed?: Pending;
  save: (p: Pending) => void;
  next?: Kind;
}) {
  const { marks, attempt, silent } = report;
  const passed = meets(task.paper, marks.accuracy, marks.pulse);
  const need = passMarks[task.paper];
  const take = attempt.exam.take;
  const bar =
    marks.trouble !== undefined && task.paper !== 'technique' && task.paper !== 'ear'
      ? Math.floor(task.study.steps[marks.trouble]!.at / task.study.meter)
      : undefined;
  return (
    <div className="read-recap">
      <small>
        {paperNames[task.paper]} ·{' '}
        {preview
          ? 'Trial run · Unsaved'
          : saving
            ? 'Saving…'
            : failed
              ? 'Save paused'
              : silent
                ? 'Nothing saved'
                : 'Saved'}
      </small>
      <h1>
        {silent
          ? 'No notes heard'
          : passed
            ? preview
              ? 'That would pass'
              : 'Paper passed'
            : 'One thing to practise'}
      </h1>
      {silent ? (
        <p>Check your keyboard and draw this paper again. It doesn’t count as a try.</p>
      ) : (
        <>
          <div className="read-metrics">
            <span>
              {pct(marks.accuracy)} notes · {pct(need.notes)} to pass
            </span>
            {marks.pulse !== undefined && (
              <span>
                {pct(marks.pulse)} on time · {pct(need.pulse)} to pass
              </span>
            )}
          </div>
          <p>
            {bar !== undefined && <strong>Bar {bar + 1} · </strong>}
            {marks.cue}
          </p>
          {task.paper === 'piece' && (
            <p>
              You played <a href={task.practice.href}>{task.title}</a> · {task.detail}.
            </p>
          )}
        </>
      )}
      {failed && (
        <div role="alert">
          Couldn’t save this paper.{' '}
          <button onClick={() => save(failed)}>Retry save</button>
        </div>
      )}
      {!silent && task.paper !== 'technique' && task.paper !== 'ear' && (
        <Sheet
          score={task.score}
          bar={bar ?? 0}
          active={
            marks.trouble === undefined ? undefined : task.study.steps[marks.trouble]!.at
          }
        />
      )}
      {!silent && take && (
        <TakePlayer
          latest={take}
          latestLabel={{ title: 'Your take', detail: task.title }}
          example={{
            label: task.paper === 'technique' ? 'Hear it' : 'Hear the score',
            notes:
              task.paper === 'technique'
                ? sample(task.exercise, task.bpm)
                : task.paper === 'ear'
                  ? []
                  : example(task.score, task.bpm),
          }}
        />
      )}
      {!silent && !passed && !preview && (
        <p>
          Work on this change now or next time. A fresh paper waits until it feels steady
          on two days.
        </p>
      )}
      <div className="read-buttons">
        {!silent && !passed && !preview && !failed && !saving ? (
          <a
            className="action primary"
            href={'#/exam?stage=' + task.stage + '&paper=' + task.paper + '&repair'}
          >
            Practise this change <Icon name="arrow" size={16} />
          </a>
        ) : next && !silent && passed ? (
          <a
            className="action primary"
            href={'#/exam?stage=' + task.stage + '&paper=' + next}
          >
            Next · {paperNames[next]} <Icon name="arrow" size={16} />
          </a>
        ) : (
          <a className="action primary" href={'#/exam?stage=' + task.stage}>
            Back to the papers <Icon name="arrow" size={16} />
          </a>
        )}
        {!silent && !passed && preview && (
          <a className="action" href={task.practice.href}>
            Practise · {task.practice.title}
          </a>
        )}
      </div>
    </div>
  );
}

const intros: Record<Kind, string[]> = {
  technique: [
    'You’ll see the name of one pattern. Play it from memory, up and back.',
    'There are no key lights and no example.',
  ],
  reading: [
    'You’ll get 30 seconds to look at a new page. Keep your hands off the keys.',
    'Then play it once with the click.',
  ],
  piece: [
    'You’ll get 3 minutes with a passage from a piece you haven’t opened here.',
    'Try anything you like in that time. Then play it once with the click.',
  ],
  ear: [
    'Listen, then play it back. The number of listens is limited.',
    'Your first try at each note is the one that counts.',
  ],
};

export default function Paper({
  status,
  practice,
  stage,
  kind,
  title,
  next,
  visitRef,
  saved,
}: {
  status: Standing['status'][number];
  practice: boolean;
  stage: string;
  kind: Kind;
  title: string;
  next?: Kind;
  visitRef: RefObject<string | undefined>;
  saved: () => void;
}) {
  const s = useProgressStore();
  const device = useMidiState();
  const [preview, setPreview] = useState(!device.connectedInput);
  const [task, set] = useState<Task>();
  const [state, move] = useState<'intro' | 'drawing' | 'play' | 'stopped' | 'done'>(
    'intro'
  );
  const [report, finish] = useState<Report>();
  const [practising] = useState(practice || (!!status.repair && !status.open));
  const [saving, busy] = useState(false);
  const [failed, retry] = useState<Pending>();
  const [error, fail] = useState('');
  const began = useRef(0);

  async function start(screen: boolean) {
    fail('');
    move('drawing');
    try {
      const drawn = await draw(stage, kind, s.sessions, s.settings, Date.now());
      setPreview(screen);
      set(drawn);
      began.current = performance.now();
      move('play');
      window.scrollTo(0, 0);
    } catch {
      fail('Couldn’t open the score. Check your connection and try again.');
      move('intro');
    }
  }
  async function save(p: Pending) {
    busy(true);
    retry(undefined);
    try {
      visitRef.current = await store.saveStudy(
        p.attempt,
        p.events,
        p.origin,
        visitRef.current
      );
      saved();
    } catch {
      retry(p);
    } finally {
      busy(false);
    }
  }
  function complete(played: Marked[]) {
    if (!task) return;
    const marks =
      task.paper === 'ear' ? average(played.map((p) => p.marks)) : played[0]!.marks;
    const silent = played.every((p) => !p.take.notes.length);
    // Preparation is playing time too, up to the few minutes it is given.
    const ms = Math.min(600000, performance.now() - began.current);
    const take = task.paper === 'ear' ? undefined : played[0]!.take;
    const attempt = recordOf(task, marks, take, Date.now(), ms);
    finish({ marks, attempt, silent });
    move('done');
    window.scrollTo(0, 0);
    const events = played.flatMap((p) => p.events);
    if (!preview && !silent && events.some((e) => e.type === 'on'))
      void save({ attempt, events, origin: played[0]!.origin });
  }

  if (report && task && state === 'done')
    return (
      <Result
        task={task}
        report={report}
        preview={preview}
        saving={saving}
        failed={failed}
        save={(p) => void save(p)}
        next={next}
      />
    );
  if (status.repair && (practising || !status.open))
    return <Practice r={status.repair} saved={saved} visitRef={visitRef} />;
  if (!status.open)
    return (
      <div className="read-recap">
        <h1>Paper complete</h1>
        <a className="action primary" href={'#/exam?stage=' + stage}>
          Back to the papers
        </a>
      </div>
    );
  if (!task || state === 'intro' || state === 'drawing' || state === 'stopped')
    return (
      <div className="read-recap">
        <small>
          {title} · {paperNames[kind]}
        </small>
        <h1>{state === 'stopped' ? 'Paper stopped' : paperNames[kind]}</h1>
        {state === 'stopped' ? (
          <p>Nothing was recorded. You’ll get new material when you start again.</p>
        ) : (
          intros[kind].map((line) => <p key={line}>{line}</p>)
        )}
        {error && <p role="alert">{error}</p>}
        {state !== 'drawing' && <Prepare stage={stage} kind={kind} />}
        <div className="read-buttons">
          {device.connectedInput && (
            <button
              className="primary"
              disabled={state === 'drawing'}
              onClick={() => void start(false)}
            >
              {state === 'drawing' ? 'Drawing…' : 'Start the paper'}{' '}
              <Icon name="arrow" size={16} />
            </button>
          )}
          <button
            className={device.connectedInput ? '' : 'primary'}
            disabled={state === 'drawing'}
            onClick={() => void start(true)}
          >
            <Icon name="piano" size={16} /> Trial run on screen
          </button>
          <a className="text-link" href={'#/exam?stage=' + stage}>
            All papers
          </a>
        </div>
        <p>
          {device.connectedInput
            ? 'Your keyboard is connected. This take counts.'
            : 'Connect your keyboard to take the paper for real. A trial run shows how it works and saves nothing.'}
        </p>
      </div>
    );
  const shared = {
    preview,
    // Switching input means a new paper, so nobody can look first and play later.
    setPreview: () => move('intro'),
    done: complete,
    stopped: () => move('stopped'),
  };
  return (
    <div className="ex-stage" key={task.item}>
      <div className="read-head">
        <div>
          <small>
            {title} · {preview ? 'Trial run' : 'One take'}
          </small>
          <h1>{paperNames[kind]}</h1>
        </div>
      </div>
      {task.paper === 'ear' ? (
        <Ear task={task} {...shared} />
      ) : (
        <Timed task={task} {...shared} />
      )}
    </div>
  );
}
