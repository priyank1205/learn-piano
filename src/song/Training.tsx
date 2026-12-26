import { Guide } from '../teaching/Classroom.tsx';
import { songLesson } from '../teaching/song.ts';
import Icon from '../Icon.tsx';
import Instrument from '../first/Instrument.tsx';
import { useMidiState } from '../midi.ts';
import { useProgressStore } from '../store/index.ts';
import { noteNameOf } from '../theory.ts';
import TakePlayer from '../daily/TakePlayer.tsx';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { artwork, piece, type Piece } from './catalog.ts';
import { songKeys, phraseOf, clip, finale } from './score.ts';
import {
  hiddenStart,
  instruction,
  masteryPlan,
  passingTempo,
  requiredPasses,
  reviewLabel,
  taskTitle,
  wholeRun,
  type Assignment,
} from './mastery.ts';
import { feedback } from './outcome.ts';
import { useLesson, type Options } from './useLesson.ts';
import { ScoreStrip, Tempo } from './Sheet.tsx';
import '../first/first.css';
import './song.css';
import './mastery.css';

type Props = Options & {
  task: Assignment;
  leave: () => void;
  advance?: (next: Assignment) => void;
};

function nextPreview(task: Assignment): Assignment | undefined {
  switch (task.kind) {
    case 'Connect':
      return task.phrase === 3
        ? { kind: 'Remember', phrase: 0, bpm: task.bpm, song: task.song }
        : { ...task, phrase: task.phrase + 1, reason: undefined };
    case 'Remember':
      return task.phrase === 3
        ? { kind: 'Polish', phrase: 0, bpm: task.bpm, song: task.song }
        : { ...task, phrase: task.phrase + 1, reason: undefined };
    case 'Polish':
      return { kind: 'Perform', phrase: 0, bpm: task.bpm, song: task.song };
  }
}
function Summary({
  lesson,
  options,
}: {
  lesson: ReturnType<typeof useLesson>;
  options: Props;
}) {
  const { flow, save, jump } = lesson;
  const { advance, leave, daily, preview } = options;
  const { sessions } = useProgressStore();
  const now = usePracticeTime();
  const work = flow.attempt!;
  const { take } = flow.performance!;
  const empty = !take.notes.length;
  const done = flow.result === 'performance';
  const plan = masteryPlan(sessions, now, flow.song);
  const next = preview
    ? nextPreview(work)
    : plan.phase !== 'Learn' && !plan.resting
      ? plan.task
      : undefined;
  const saved = lesson.status === 'saved';
  const finishedPreview = preview && work.passed && wholeRun(work.kind);
  const offer =
    advance &&
    (preview || saved) &&
    done &&
    next &&
    (work.passed || (!preview && next.kind !== work.kind));
  const date =
    saved && work.passed && plan.resting && plan.due ? reviewLabel(plan.due, now) : null;
  const slowRetry =
    !preview &&
    work.kind === 'Polish' &&
    !work.passed &&
    flow.bpm > 36 &&
    ['early', 'late', 'notes'].includes(work.issue ?? '');
  const retry = () => {
    if (slowRetry) flow.adjust(-6);
    jump(finale);
  };
  return (
    <section className="song-center mastery-summary">
      <div className="song-cover" />
      <div className="eyebrow">
        {work.kind} · {flow.piece.title}
      </div>
      <h1>
        {empty
          ? 'Ready for another try?'
          : work.passed
            ? work.kind === 'Connect'
              ? 'A smooth connection'
              : work.kind === 'Remember'
                ? 'You remembered it'
                : work.kind === 'Polish'
                  ? preview
                    ? 'Notes in place'
                    : 'A steady pulse'
                  : 'Played from memory'
            : !done
              ? 'Take it one bar at a time'
              : work.helped
                ? 'A little help this time'
                : 'One change to practise'}
      </h1>
      <p>
        {empty
          ? 'No notes came through. Check your keyboard and try again.'
          : feedback(work, preview)}
      </p>
      {date ? (
        <strong className="return-date">
          <Icon name="clock" />
          {date}
        </strong>
      ) : (
        work.onTime !== undefined &&
        !empty && (
          <span className="timing-detail">
            {work.onTime} of {flow.steps.length} steps on time · {work.bpm} bpm
          </span>
        )
      )}
      {saved && wholeRun(work.kind) && work.passed && !date && (
        <p>
          {plan.passes} of {requiredPasses} independent performances. One more to start
          spaced reviews.
        </p>
      )}
      <div className="lake-actions">
        {daily || date || finishedPreview ? (
          <button className="action primary" onClick={leave}>
            {daily ? 'Continue practice' : 'Back to song'} <Icon name="arrow" />
          </button>
        ) : lesson.status === 'saving' ? (
          <button className="action primary" disabled>
            Saving…
          </button>
        ) : offer ? (
          <button className="action primary" onClick={() => advance(next)}>
            {next.kind === 'Perform' && work.kind === 'Perform'
              ? 'Play again'
              : next.kind + ' · ' + taskTitle(next)}{' '}
            <Icon name="arrow" />
          </button>
        ) : (
          <button className="action primary" onClick={retry}>
            <Icon name="repeat" />
            {slowRetry ? 'Try 6 bpm slower' : 'Try again'}
          </button>
        )}
        {!daily && offer && (
          <button className="action secondary" onClick={leave}>
            Finish for today
          </button>
        )}
        {!daily && (date || finishedPreview) && (
          <button onClick={retry}>Play again</button>
        )}
      </div>
      {!!take.notes.length && flow.teachingCue && (
        <Guide
          id={'song/' + flow.song + '/' + flow.stage}
          preview={flow.preview}
          auto={false}
          cue="Try the difficult change in a shorter phrase."
          problem={flow.teachingCue}
          build={() => songLesson(flow)}
        />
      )}
      {!empty && (
        <TakePlayer
          latest={take}
          latestLabel={{
            title: 'Hear your take',
            detail: work.helped
              ? 'With help'
              : hiddenStart(work.kind)
                ? 'Score hidden'
                : undefined,
          }}
          example={{ label: 'Hear the example', notes: clip(flow.steps, flow.bpm) }}
        />
      )}
      {saved && !preview && !daily && work.performance && (
        <a
          className="text-link"
          href={'#/portfolio?piece=' + flow.song + '&edition=easy'}
        >
          Compare in portfolio <Icon name="arrow" size={15} />
        </a>
      )}
      <small role="status">
        {preview
          ? 'Preview · Nothing saved'
          : daily
            ? 'Part of today’s practice'
            : done
              ? save
              : 'Partial takes aren’t saved.'}
      </small>
    </section>
  );
}

function HiddenScore({
  music,
  phrase,
  beat,
  full,
}: {
  music: Piece;
  phrase: number;
  beat: number | undefined;
  full: boolean;
}) {
  return (
    <div className="memory-window">
      <span>{full ? 'Phrase ' + (phrase + 1) + ' of 4' : music.titles[phrase]}</span>
      <div className="memory-beats" aria-hidden="true">
        {Array.from({ length: music.meter }, (_, i) => (
          <i
            data-lit={
              beat !== undefined && (Math.floor(beat) + music.meter) % music.meter === i
            }
            key={i}
          />
        ))}
      </div>
    </div>
  );
}

export default function Training(options: Props) {
  const { task, leave, daily, preview } = options;
  const lesson = useLesson(options);
  const music = piece(task.song);
  const { flow, act, key, beat, jump, pause, pulse, listen, error, save } = lesson;
  const device = useMidiState();
  const full = wholeRun(task.kind);
  const memory = hiddenStart(task.kind);
  const { clock, steps, ready, paused, hidden, result } = flow;
  const timed = clock?.kind === 'timed';
  const demo = clock?.kind === 'demo';
  const at = steps[0]!.at + Math.max(0, beat);
  const countIn = timed && beat < 0;
  const current =
    (demo || timed ? steps.findLast((s) => s.at <= at) : flow.target) ?? steps.at(-1)!;
  const phrase = phraseOf(current);
  const visible = full ? steps.filter((s) => phraseOf(s) === phrase) : steps;
  const masked = hidden && !demo;
  const mark =
    masked || !(flow.guides || demo) || clock?.kind === 'ring'
      ? []
      : current.keys.filter((p) => demo || !preview || !flow.hand.selected.includes(p));
  const cue = countIn
    ? 'Get ready · ' + Math.ceil(-beat)
    : clock?.kind === 'ring'
      ? 'Let it ring'
      : masked
        ? timed
          ? 'Play through'
          : flow.wrong !== undefined
            ? 'Try that step again'
            : flow.hand.selected.length
              ? 'Add the other hand'
              : flow.hand.cursor
                ? 'Keep going'
                : 'From memory'
        : current.keys.map((p) => noteNameOf(p)).join(' + ');
  const detail = demo
    ? 'Listen first. Your turn follows.'
    : countIn
      ? 'Start after ' + flow.countInBeats + ' clicks.'
      : clock?.kind === 'ring'
        ? 'Release both hands when you’re ready.'
        : timed
          ? 'Stay with the click, even if you miss a note.'
          : !masked && flow.wrong !== undefined
            ? 'That was ' + noteNameOf(flow.wrong) + '. Try the highlighted step.'
            : masked
              ? 'The notes are hidden. Reveal them whenever you need a clue.'
              : preview && current.keys.length > 1
                ? 'Tap both notes together or one at a time.'
                : task.kind === 'Connect'
                  ? 'Play through the change without stopping.'
                  : 'Play both hands at your own pace.';
  const tempoControl = <Tempo flow={flow} adjust={(n) => act(() => flow.adjust(n))()} />;
  return (
    <div className="song-studio mastery-studio" style={artwork(flow.song)}>
      <div className="song-top">
        <button className="song-back" onClick={leave}>
          <Icon name="previous" />
          {daily ? (result ? 'Continue' : 'Skip') : 'Songs'}
        </button>
        <span>
          <Icon name="song" size={16} />
          {music.title}
        </span>
        {!paused && !result && (
          <button className="song-back" onClick={pause}>
            <Icon name="pause" size={14} /> Pause
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {paused ? (
        <div className="song-center">
          <div className="song-cover" />
          <h1>Take a breather.</h1>
          <p>
            {!preview && !device.connectedInput
              ? 'Reconnect your keyboard to continue.'
              : 'Start this exercise again when you’re ready.'}
          </p>
          <button
            className="action primary"
            disabled={!preview && !device.connectedInput}
            onClick={act(() => flow.resume())}
          >
            Resume <Icon name="play" />
          </button>
        </div>
      ) : result ? (
        <Summary lesson={lesson} options={options} />
      ) : ready ? (
        <section className="song-center">
          <div className="song-cover" />
          <div className="eyebrow">
            {task.kind} · {full ? 'Eight bars' : 'Two bars'}
          </div>
          <h1>{taskTitle(task)}</h1>
          <p>{instruction(task)}</p>
          {preview ? (
            <p>
              Try the notes at your own pace. Connect MIDI for timing and saved progress.
            </p>
          ) : (
            <>
              <p>
                {flow.countInBeats} clicks, then play.{' '}
                {full
                  ? 'Aim for at least ' + passingTempo(flow.song) + ' bpm.'
                  : 'Hold each bass note into its last beat.'}
              </p>
              {tempoControl}
            </>
          )}
          <button
            className="action primary"
            onClick={
              preview
                ? act(() => {
                    if (demo) listen();
                    flow.start();
                  })
                : pulse
            }
          >
            <Icon name="play" />
            {preview ? 'Start playing' : 'Start count-in'}
          </button>
          {!full && (
            <button onClick={listen}>
              <Icon name={demo ? 'pause' : 'sound'} />
              {demo ? 'Stop' : 'Hear example'}
            </button>
          )}
        </section>
      ) : (
        <div className="song-work" data-wide={!!flow.piece.range}>
          <div className="song-heading">
            <div>
              <div className="eyebrow">
                {task.kind} · {full ? 'Eight bars' : 'Two bars'}
              </div>
              <h1>{taskTitle(task)}</h1>
            </div>
            <button onClick={() => jump(finale)}>
              <Icon name="repeat" />
              Restart
            </button>
          </div>
          {!clock && !result && !hidden && !memory && (
            <Guide
              id={'song/' + flow.song + '/' + flow.stage}
              preview={preview}
              problem={
                flow.wrong !== undefined
                  ? { at: flow.hand.cursor, played: [flow.wrong] }
                  : undefined
              }
              auto={!flow.hand.cursor && flow.guides}
              cue="Find the shape of this phrase together."
              before={() => flow.beginWalkthrough(performance.now())}
              after={() => flow.hand.resume(performance.now())}
              build={() => songLesson(flow)}
            />
          )}
          <section className="song-sheet">
            <div className="song-cue" aria-live={timed ? 'off' : 'polite'}>
              <strong>{cue}</strong>
              <p>{detail}</p>
            </div>
            {masked ? (
              <HiddenScore
                music={music}
                phrase={phrase}
                beat={countIn ? undefined : timed ? at : current.at}
                full={full}
              />
            ) : (
              <ScoreStrip
                steps={visible}
                current={current}
                beat={clock && !countIn ? at : undefined}
              />
            )}
            <div className="song-line">
              <i
                style={{
                  width:
                    (100 * (timed || demo ? steps.indexOf(current) : flow.hand.cursor)) /
                      steps.length +
                    '%',
                }}
              />
            </div>
          </section>
          <Instrument
            preview={preview}
            range={flow.piece.range ?? [48, 67]}
            bindings={songKeys(flow.song)}
            onKey={key}
            guide={mark}
            selected={flow.hand.selected}
            caption={preview ? 'Preview · Unsaved' : 'MIDI keyboard'}
          >
            {preview
              ? 'Tap keys or type shortcuts'
              : masked
                ? 'Score hidden'
                : 'Both hands'}
          </Instrument>
          <div className="song-tools">
            {!full && (
              <button disabled={timed || clock?.kind === 'ring'} onClick={listen}>
                <Icon name={demo ? 'pause' : 'sound'} />
                {demo ? 'Stop' : 'Hear passage'}
              </button>
            )}
            {memory ? (
              <button
                disabled={demo || clock?.kind === 'ring'}
                onClick={act(() => flow.reveal(current))}
              >
                <Icon name="piano" />
                {hidden ? 'Reveal notes' : 'Hide notes'}
              </button>
            ) : (
              <button disabled={demo} onClick={act(() => flow.toggleGuides())}>
                <Icon name="piano" />
                {flow.guides ? 'Hide keys' : 'Show keys'}
              </button>
            )}
            {!full && !timed && tempoControl}
          </div>
          <small role="status">
            {flow.helped
              ? 'Guided run · Retry anytime without help'
              : preview
                ? ''
                : save}
          </small>
        </div>
      )}
    </div>
  );
}
