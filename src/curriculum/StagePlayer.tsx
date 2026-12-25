import { use, useMemo, useRef, useState, type ReactNode } from 'react';
import { Turn, type DailyTune, type Result } from '../book/Player.tsx';
import type { Turn as Played } from '../book/useTurn.ts';
import type { Tune } from '../book/tunes.ts';
import Icon from '../Icon.tsx';
import { useMidiState } from '../midi.ts';
import { barOf } from '../reading/check.ts';
import { arrangement } from '../reading/music.ts';
import { piece, songUrl } from '../song/catalog.ts';
import { courses, isCourse } from '../song/course/plan.ts';
import { store } from '../store/index.ts';
import type { StudyAttempt } from './progress.ts';
import {
  barLabel,
  partLabel,
  checkSpeed,
  describe,
  piecePlan,
  firstRecital,
  stageAttempt,
  stageProgress,
  type Passage,
  type StageSong,
} from './stagePiece.ts';
import { loadStageScore, stagePage } from './stageScore.ts';
import './stagePlayer.css';

function cue(id: StageSong, p: Passage) {
  if (p.kind === 'repair')
    return 'Take just this bar slowly. Then return to the same passage.';
  if (p.kind === 'check')
    return 'Follow the score without key lights. Keep the pulse through any slip.';
  if (p.kind === 'pulse') return 'Count in, then stay with the beat without key lights.';
  if (id === 'first-snow')
    return 'Rest your right hand over the starting keys. Let each long note ring.';
  if (isCourse(id)) return courses[id].chapters.findLast((c) => c.start <= p.from)!.cue;
  if (p.part === 'bass')
    return 'Find the bass changes. Hold each note until the next one arrives.';
  if (p.part === 'both')
    return 'Line up both hands at the start of each bar. Let the melody move over the bass.';
  return id === 'ode-to-joy'
    ? 'Listen for repeated notes. Let each key rise before you play it again.'
    : 'Count in threes. Let the first beat guide the next two.';
}

export default function StagePlayer({
  id,
  daily,
  preview: screen,
  startCheck,
  wholeMelody,
  after,
}: {
  id: StageSong;
  daily?: DailyTune;
  preview?: boolean;
  startCheck?: boolean;
  wholeMelody?: boolean;
  after: ReactNode;
}) {
  const plan = wholeMelody && id === 'first-snow' ? firstRecital : piecePlan(id);
  const pending = loadStageScore(plan);
  if (pending) use(pending);
  const device = useMidiState();
  const [tryScreen, choose] = useState(false);
  const preview = screen ?? (!device.connectedInput || tryScreen);
  const [progress, advance] = useState(() =>
    stageProgress(id, store.sessions, Date.now(), [], plan)
  );
  const [task, setTask] = useState(startCheck ? plan.check : progress.next);
  const [round, repeat] = useState(0);
  const [slow, ease] = useState(false);
  const [saving, wait] = useState(false);
  const [failed, retry] = useState<{ attempt: StudyAttempt; turn: Played }>();
  const visit = useRef<string | undefined>(undefined);
  const trials = useRef<StudyAttempt[]>([]);
  const head = useRef<HTMLDivElement>(null);
  const page = useMemo(() => stagePage(plan, task), [plan, task]);
  const score = useMemo(() => arrangement(page, task.part), [page, task]);
  const check = task.kind === 'check';
  const timed = check || task.kind === 'pulse';
  const target = checkSpeed(plan, task);
  const bpm = timed && !slow ? target : Math.max(28, Math.round(target * 0.7));
  const idea = cue(id, task);
  const group = plan.groups.find((g) => g.includes(task));
  const label =
    task.kind === 'repair'
      ? 'One bar, then back to the passage'
      : group
        ? group.length === 1
          ? 'Guided practice'
          : 'Step ' +
            (group.indexOf(task) + 1) +
            ' of ' +
            group.length +
            ' in this passage'
        : plan.takes === 1
          ? 'Play once without help'
          : progress.count + ' of ' + plan.takes + ' clean takes';
  const tune = {
    id: 'stage/' + id + '/' + task.from + '/' + task.to,
    title: plan.title,
    idea,
    tip: piece(id).tip,
    key: page.key,
    chords: '',
    bpm,
    meter: (page.meter + '/4') as Tune['meter'],
  };
  function move(p: Passage, slower = false) {
    setTask(p);
    ease(slower);
    repeat((n) => n + 1);
    head.current?.scrollIntoView({ block: 'start' });
  }
  async function save(attempt: StudyAttempt, turn: Played) {
    retry(undefined);
    wait(true);
    daily?.saving(true);
    try {
      if (daily) {
        await daily.write(attempt, turn.events, turn.origin);
        daily.record(attempt.result);
      } else
        visit.current = await store.saveStudy(
          attempt,
          turn.events,
          turn.origin,
          visit.current
        );
      advance(stageProgress(id, store.sessions, attempt.ts, [], plan));
    } catch {
      retry({ attempt, turn });
    } finally {
      wait(false);
      daily?.saving(false);
    }
  }
  function record(turn: Played): Result {
    if (turn.silent) return { ...turn, pass: false };
    const { trouble } = turn.feedback;
    const bar = trouble === undefined ? undefined : task.from + barOf(score, trouble);
    const attempt = stageAttempt(
      plan,
      task,
      turn.feedback,
      bar,
      bpm,
      turn.ms,
      Date.now()
    );
    if (preview) {
      trials.current.push(attempt);
      advance(stageProgress(id, store.sessions, attempt.ts, trials.current, plan));
      daily?.record(attempt.result === 'retry' ? 'retry' : 'practice');
    } else void save(attempt, turn);
    return { ...turn, pass: attempt.result === 'pass' };
  }
  function say(r: Result) {
    if (r.silent) return ['Nothing came through', 'Check your connection and try again.'];
    if (saving) return ['Saving your take…', ''];
    if (failed) return ['Your take is still here', 'Retry saving before moving on.'];
    if (r.pass)
      return [
        preview ? 'That would pass' : progress.passed ? 'Piece passed' : 'One clean take',
        preview
          ? 'Preview only. Use MIDI to save a check.'
          : progress.passed
            ? 'You can stop here. Your place is saved.'
            : 'One more complete take when you feel ready.',
      ];
    if (progress.last?.result === 'retry')
      return [
        progress.next.kind === 'repair' ? describe(progress.next) : 'Try once more',
        r.feedback.cue,
      ];
    if (timed && slow)
      return ['Steady at ' + bpm + ' bpm', 'Try the check at ' + target + ' bpm.'];
    if (task.kind === 'repair') return ['Bar connected', 'Now try it in context.'];
    if (group?.at(-1) === task)
      return [
        'Passage complete',
        preview
          ? 'Preview only. Connect MIDI to save.'
          : 'Saved. You can pause here or keep going.',
      ];
    return ['You have the notes', describe(progress.next)];
  }
  function next(r: Result) {
    if (saving) return <span role="status">Saving…</span>;
    if (failed)
      return (
        <button
          className="primary"
          onClick={() => void save(failed.attempt, failed.turn)}
        >
          Retry save
        </button>
      );
    if (r.silent)
      return (
        <button className="primary" onClick={() => move(task, slow)}>
          Try again
        </button>
      );
    const finished = r.pass && progress.passed;
    return (
      <>
        {finished ? (
          after
        ) : (
          <button className="primary" onClick={() => move(progress.next)}>
            {progress.next.kind === 'repair'
              ? describe(progress.next)
              : r.pass
                ? 'Play again'
                : progress.last?.result === 'retry'
                  ? 'Try again'
                  : 'Next · ' + describe(progress.next)}{' '}
            <Icon name="arrow" size={15} />
          </button>
        )}
        {finished ? (
          <button onClick={() => move(plan.check)}>Play again</button>
        ) : timed && !slow && !r.pass ? (
          <button onClick={() => move(task, true)}>Slower</button>
        ) : null}
      </>
    );
  }
  return (
    <div className="reading tune stage-player">
      <div className="stage-heading" ref={head}>
        <div>
          <small>
            {daily ? 'Stage piece' : plan.title} · {label}
          </small>
          <h1>{describe(task)}</h1>
        </div>
        <details>
          <summary>Practice options</summary>
          <div className="stage-choices">
            <label>
              Choose a passage
              <select
                disabled={saving || !!failed}
                value={group ? task.from : task.kind === 'repair' ? 'repair' : 'check'}
                onChange={(e) => {
                  move(
                    plan.groups.find((g) => g[0]!.from === Number(e.target.value))?.[0] ??
                      plan.check
                  );
                  if (e.target.value === 'check')
                    e.currentTarget.closest('details')!.open = false;
                }}
              >
                {task.kind === 'repair' && (
                  <option disabled value="repair">
                    {describe(task)}
                  </option>
                )}
                {plan.groups.map(([p]) => (
                  <option key={p!.from} value={p!.from}>
                    {barLabel(p!)}
                  </option>
                ))}
                <option value="check">Full check</option>
              </select>
            </label>
            {group && group.length > 1 && (
              <div className="stage-hands" role="group" aria-label="Practice step">
                {group.map((p) => (
                  <button
                    key={partLabel(p)}
                    aria-pressed={p === task}
                    disabled={saving || !!failed}
                    onClick={(e) => {
                      move(p);
                      e.currentTarget.closest('details')!.open = false;
                    }}
                  >
                    {partLabel(p)}
                  </button>
                ))}
              </div>
            )}
            {!daily && (
              <a href={songUrl(id)} className="text-link">
                Open in Songs
              </a>
            )}
            <p>
              For the stage check, play {plan.bars} bars{' '}
              {plan.check.part === 'treble' ? 'with the right hand' : 'with both hands'}{' '}
              at {plan.target} bpm. Aim for {Math.round(plan.accuracy * 100)}% right notes
              and 85% on time, {plan.takes === 1 ? 'once' : 'twice'}.
            </p>
            {preview && (
              <small>On-screen practice is temporary. Connect MIDI to save.</small>
            )}
          </div>
        </details>
      </div>
      <p className="read-tip">{idea}</p>
      {timed && (
        <div className="tune-tools">
          <div className="segmented" role="group" aria-label="Tempo">
            <button
              disabled={saving || !!failed}
              aria-pressed={slow}
              className={slow ? 'active' : ''}
              onClick={() => move(task, true)}
            >
              Slow practice · {Math.max(28, Math.round(target * 0.7))}
            </button>
            <button
              disabled={saving || !!failed}
              aria-pressed={!slow}
              className={slow ? '' : 'active'}
              onClick={() => move(task)}
            >
              Check · {target}
            </button>
          </div>
          <small>
            {slow
              ? 'Practice only'
              : (check ? Math.round(plan.accuracy * 100) : 90) + '% notes · 85% on time'}
          </small>
        </div>
      )}
      <Turn
        key={[round, preview].join()}
        tune={tune}
        page={page}
        part={task.part}
        bpm={bpm}
        timed={timed}
        preview={preview}
        daily={!!daily}
        band={false}
        startLit={!timed}
        setPreview={choose}
        done={record}
        say={say}
        next={next}
      />
    </div>
  );
}
