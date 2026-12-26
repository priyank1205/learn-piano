import { findWork, workUrl } from '../recital/programmes.ts';
import { isStageSong, stagePieceUrl, stageProgress } from '../curriculum/stagePiece.ts';
import { Guide } from '../teaching/Classroom.tsx';
import { correction } from '../teaching/lesson.ts';
import { songLesson } from '../teaching/song.ts';
import { useState } from 'react';
import BarRoom from './skills/BarRoom.tsx';
import { ScoreStrip, Tempo } from './Sheet.tsx';
import { masteryPlan, type Assignment } from './mastery.ts';
import { asOf, usePracticeTime } from '../journey/usePracticeTime.ts';
import { useProgressStore } from '../store/index.ts';
import Icon from '../Icon.tsx';
import { useMidiState } from '../midi.ts';
import { noteNameOf } from '../theory.ts';
import Instrument from '../first/Instrument.tsx';
import '../first/first.css';
import TakePlayer from '../daily/TakePlayer.tsx';
import {
  barOf,
  songKeys,
  phraseOf,
  clip,
  finale,
  fingerFor,
  parts,
  score,
  type Step,
} from './score.ts';
import { changeAt, type SongFlow } from './flow.ts';
import { useLesson, type Options } from './useLesson.ts';

function names(step: Step) {
  return step.keys.map((p) => noteNameOf(p)).join(' + ');
}
function tip(flow: SongFlow, step: Step) {
  if (flow.clock?.kind === 'ring')
    return 'Let the final chord ring, then lift both hands.';
  if (flow.clock?.kind === 'demo')
    return 'Watch the keys. Your turn comes after the piano.';
  if (flow.clock?.kind === 'timed')
    return 'Keep going with the beat, even if you miss a note.';
  if (flow.wrong !== undefined) return correction(flow.wrong, step.keys);
  if (flow.singleBar) return 'Play this bar once, then try the whole phrase.';
  if (flow.isolated) return 'Just these two steps. Take as long as you need.';
  if (!flow.preview && step.keys.length > 1 && flow.hand.selected.length)
    return 'Hold both notes together. Release any other keys.';
  if (flow.hand.selected.length)
    return (
      'Now add ' +
      noteNameOf(step.keys.find((p) => !flow.hand.selected.includes(p))!) +
      '.'
    );
  if (step.keys.length > 1)
    return flow.preview
      ? 'Tap both keys, one at a time or together.'
      : 'Play together. Hold the low note for ' + step.leftDuration + ' beats.';
  if (step.at < 0 && (flow.performing || flow.stage % 3 === 2))
    return 'Right hand alone. Add the bass on the next E.';
  if (flow.performing)
    return 'Keep the melody moving. Hold each bass note to its next change.';
  if (flow.piece.stage && flow.piece.reference !== undefined)
    return step.left
      ? 'Hold the low key for the bar.'
      : 'Listen for the space between the melody notes.';
  if (flow.stage % 3 === 1)
    return (
      'Use your left ' +
      fingerFor(step, step.left!) +
      (fingerFor(step, step.left!) === 'thumb' ? '' : ' finger') +
      '. Hold for ' +
      step.duration +
      ' beats.'
    );
  if (flow.stage % 3 === 2) return 'Keep the bass down while your right hand moves.';
  const cue = flow.piece.cues?.[flow.phrase];
  if (!flow.hand.cursor && cue) return cue;
  if (!flow.hand.cursor)
    return step.right === 60
      ? 'Start with your right thumb on middle C.'
      : 'Right thumb on middle C. Start with your ' +
          fingerFor(step, step.right!) +
          ' finger.';
  if (step.duration === 0.5) return 'Half a beat. Count “and” between clicks.';
  return step.duration > 1
    ? 'Let this note ring for ' + step.duration + ' beats.'
    : 'Hold for one beat. The piano waits for you.';
}

function Recap({
  flow,
  retry,
  advance,
  review,
  leave,
  save,
}: {
  flow: SongFlow;
  retry: () => void;
  advance: (task: Assignment) => void;
  review: (i: number) => void;
  leave: () => void;
  save: string;
}) {
  const { take, timed, onTime, trouble } = flow.performance!;
  const { sessions } = useProgressStore();
  const now = usePracticeTime();
  const plan = masteryPlan(sessions, now, flow.song);
  const full = score(finale, flow.song);
  const next: Assignment = flow.preview
    ? { kind: 'Connect', phrase: 1, bpm: 54, song: flow.song }
    : plan.task;
  const completed = flow.result === 'performance';
  const concert = findWork(flow.song);
  const stage =
    isStageSong(flow.song) &&
    !flow.preview &&
    completed &&
    save === 'Saved on this device'
      ? stageProgress(flow.song, sessions, asOf(now, sessions))
      : undefined;
  const change =
    take.notes.length && trouble !== undefined ? changeAt(full, trouble) : null;
  return (
    <div className="song-center">
      <div className="song-cover" />
      <div className="eyebrow">
        {flow.piece.title} · {timed ? flow.bpm + ' bpm' : 'Your pace'}
      </div>
      <h1>
        {completed
          ? timed && !flow.performance!.correct
            ? 'A take to learn from'
            : 'You played all eight bars.'
          : !take.notes.length
            ? 'Ready for another try?'
            : 'Let’s take it slower.'}
      </h1>
      <p>
        {!take.notes.length
          ? 'No notes came through. Check your keyboard, then try again.'
          : timed
            ? onTime +
              ' of ' +
              full.length +
              ' steps landed on time.' +
              (completed ? '' : ' This partial take won’t be saved.')
            : take.corrections
              ? 'You found your way back to the melody.'
              : 'You played every change without an extra note.'}
      </p>
      <div className="lake-actions">
        {completed && !change && !plan.resting && (
          <button className="action primary" onClick={() => advance(next)}>
            {next.kind === 'Connect' ? 'Connect phrases' : next.kind + ' next'}{' '}
            <Icon name="arrow" />
          </button>
        )}
        {change && (
          <button className="action primary" onClick={() => review(trouble!)}>
            Practise {change.map(names).join(' → ')}
          </button>
        )}
        <button
          className={change || completed ? 'action secondary' : 'action primary'}
          onClick={retry}
        >
          <Icon name="repeat" />
          Play again
        </button>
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
      {take.notes.length > 0 && (
        <TakePlayer
          latest={take}
          latestLabel={{ title: 'Hear your take' }}
          example={{
            label: flow.piece.composer ? 'Hear arrangement' : 'Hear original',
            notes: clip(full, flow.piece.tempo),
          }}
        />
      )}
      <p role="status">
        {flow.preview
          ? 'On-screen preview · This take won’t be saved.'
          : completed
            ? save
            : ''}
      </p>
      {completed && !flow.preview && save === 'Saved on this device' && (
        <a
          className="text-link"
          href={'#/portfolio?piece=' + flow.song + '&edition=easy'}
        >
          Compare in portfolio <Icon name="arrow" size={15} />
        </a>
      )}
      {concert && completed && !flow.preview && save === 'Saved on this device' && (
        <a className="text-link" href={workUrl(concert)}>
          Prepare my performance <Icon name="arrow" size={15} />
        </a>
      )}
      {stage &&
        (stage.passed ? (
          <p>Stage check passed</p>
        ) : (
          <a className="text-link" href={stagePieceUrl(stage.plan.id) + '&check'}>
            Try the stage check · {stage.plan.target} bpm <Icon name="arrow" size={15} />
          </a>
        ))}
      <button onClick={leave}>
        Back to song <Icon name="arrow" />
      </button>
    </div>
  );
}

export default function Studio(
  props: Options & {
    explore?: number;
    leave: () => void;
    advance: (task: Assignment) => void;
  }
) {
  const { leave, preview } = props;
  const [exploring, openBar] = useState(
    props.explore ? { bar: props.explore, fromPage: true } : undefined
  );
  const { flow, act, key, beat, jump, pause, pulse, listen, save, error } =
    useLesson(props);
  const device = useMidiState();
  const { clock, steps, stage, result, isolated, performing } = flow;
  const { titles } = flow.piece;
  const recap = result === 'performance' || result === 'incomplete';
  const demo = clock?.kind === 'demo';
  const ringing = result === 'part' && clock?.kind === 'pulse';
  const playing = demo || clock?.kind === 'timed';
  const countIn = !!clock && !demo && clock.kind !== 'ring' && beat < 0;
  const at = steps[0]!.at + Math.max(0, beat);
  const current =
    (playing ? steps.findLast((s) => s.at <= at) : flow.target) ?? steps.at(-1)!;
  const phrase = phraseOf(current);
  const visible = performing ? steps.filter((s) => phraseOf(s) === phrase) : steps;
  const index = flow.full ? phrase : flow.phrase;
  const progress = playing ? steps.indexOf(current) : flow.hand.cursor;
  const guides = !!demo || flow.guides;
  const marked =
    !guides || result || clock?.kind === 'ring'
      ? []
      : current.keys.filter((p) => demo || !preview || !flow.hand.selected.includes(p));
  const bar = barOf(current) + 1 + (flow.full ? 0 : flow.phrase * 2);
  if (exploring)
    return (
      <BarRoom
        place={{
          song: flow.song,
          full: false,
          compact: true,
          bar: exploring.bar,
          side:
            flow.full || stage % 3 === 2 ? undefined : stage % 3 === 0 ? 'right' : 'left',
        }}
        range={flow.full || exploring.fromPage ? [1, 8] : [index * 2 + 1, index * 2 + 2]}
        preview={preview}
        bpm={flow.bpm}
        leave={(point) => {
          openBar(undefined);
          act(() => {
            if (exploring.fromPage) flow.fromBar(point.bar, point.side);
            flow.resume();
          })();
        }}
      />
    );
  const tempoControl = <Tempo flow={flow} adjust={(n) => act(() => flow.adjust(n))()} />;
  return (
    <div className="song-studio">
      <div className="song-top">
        <button className="song-back" onClick={leave}>
          <Icon name="previous" /> Songs
        </button>
        <span>
          <Icon name="song" size={16} /> {flow.piece.title}
        </span>
        {!flow.paused && !recap && (
          <button className="song-back" onClick={pause}>
            <Icon name="pause" size={14} /> Pause
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {flow.paused ? (
        <div className="song-center">
          <div className="song-cover" />
          <h1>Take a breather.</h1>
          <p>
            {!preview && !device.connectedInput
              ? 'Reconnect your keyboard to continue.'
              : flow.ready
                ? 'Start the performance when you’re ready.'
                : 'You’re on “' + titles[index] + '”. Your place is here.'}
          </p>
          <button
            className="action primary"
            disabled={!preview && !device.connectedInput}
            onClick={act(() => flow.resume())}
          >
            Resume <Icon name="play" />
          </button>
        </div>
      ) : recap ? (
        <Recap
          flow={flow}
          leave={leave}
          retry={() => jump(finale)}
          advance={props.advance}
          review={(i) => act(() => flow.isolate(i))()}
          save={save}
        />
      ) : flow.ready ? (
        <div className="song-center">
          <div className="song-cover" />
          <div className="eyebrow">Four phrases · Eight bars</div>
          <h1>
            {flow.piece.composer ? 'Play the full arrangement' : 'Play the whole song'}
          </h1>
          <p>
            Follow the score with both hands. Key guides fade out here. You can bring them
            back anytime.
          </p>
          <div className="lake-actions">
            <button className="action primary" onClick={act(() => flow.start())}>
              <Icon name="play" />
              At my pace
            </button>
            {!preview && (
              <button className="action secondary" onClick={pulse}>
                <Icon name="metronome" />
                With a beat
              </button>
            )}
          </div>
          {preview ? (
            <p>
              On-screen preview · Unsaved
              <br />
              Connect MIDI for a timed take and a recording you can keep.
            </p>
          ) : (
            <>
              <p>
                With a beat, wait for {flow.countInBeats} clicks, then play straight
                through.
              </p>
              {tempoControl}
            </>
          )}
          <button className="song-back" onClick={() => jump(0)}>
            Revisit the first phrase <Icon name="arrow" />
          </button>
        </div>
      ) : (
        <div className="song-work" data-wide={!!flow.piece.range}>
          <div className="song-heading">
            <div>
              <div className="eyebrow">
                {isolated
                  ? flow.singleBar
                    ? 'Bar ' + bar + ' · Play once'
                    : 'Just this change'
                  : performing
                    ? (flow.piece.composer ? 'Full arrangement · ' : 'Full song · ') +
                      (index + 1) +
                      ' of 4'
                    : 'Phrase ' + (index + 1) + ' of 4'}
              </div>
              <h1>{titles[index]}</h1>
            </div>
            {performing ? (
              <button onClick={() => jump(finale)}>
                <Icon name="repeat" /> Restart
              </button>
            ) : !isolated ? (
              <div className="song-parts">
                {parts.map((p, i) => (
                  <button
                    key={p}
                    aria-pressed={stage % 3 === i}
                    onClick={() => jump(index * 3 + i)}
                  >
                    {p}
                  </button>
                ))}
              </div>
            ) : (
              <button onClick={() => jump(stage)}>
                Back to {flow.full ? 'song' : 'part'}
              </button>
            )}
          </div>
          {!clock && !result && !performing && (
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
            <div className="song-cue" aria-live="polite">
              <strong>
                {countIn
                  ? 'Get ready · ' + Math.ceil(-beat)
                  : ringing
                    ? 'Let it ring'
                    : result === 'part'
                      ? 'Part complete'
                      : result === 'change'
                        ? flow.singleBar
                          ? 'Bar complete'
                          : 'Change complete'
                        : names(current)}
              </strong>
              <p>
                {ringing
                  ? 'Hold through the last beat of the bar.'
                  : result
                    ? result === 'part'
                      ? stage === finale - 1
                        ? 'Up next · Put the song together.'
                        : 'Up next · ' +
                          (stage % 3 === 2 ? titles[index + 1] : parts[(stage % 3) + 1])
                      : 'Now try it in context.'
                    : countIn
                      ? 'Start on ' +
                        names(current) +
                        ' after ' +
                        flow.countInBeats +
                        ' clicks.'
                      : tip(flow, current)}
              </p>
            </div>
            <ScoreStrip
              steps={visible}
              current={current}
              beat={clock && !countIn && clock.kind !== 'ring' ? at : undefined}
            />
            <div className="song-line">
              <i style={{ width: (100 * progress) / steps.length + '%' }} />
            </div>
          </section>
          <Instrument
            preview={preview}
            range={flow.piece.range ?? [48, 67]}
            bindings={songKeys(flow.song)}
            onKey={key}
            guide={marked}
            selected={flow.hand.selected}
            caption={preview ? 'Preview · Unsaved' : 'MIDI keyboard'}
          >
            {preview && !(flow.piece.cues && guides)
              ? 'Tap keys or type shortcuts'
              : guides
                ? current.keys
                    .map((p) => noteNameOf(p) + ' · ' + fingerFor(current, p))
                    .join('   /   ')
                : performing || isolated
                  ? 'Follow the score'
                  : parts[stage % 3]}
          </Instrument>
          <div className="song-tools">
            {!performing && (
              <button
                disabled={!!result || !!clock}
                className="explore-bar"
                onClick={() => {
                  pause();
                  openBar({ bar, fromPage: false });
                }}
              >
                <Icon name="sparkle" />
                Explore bar {bar}
              </button>
            )}
            {!performing && (
              <button disabled={!!result} aria-pressed={demo} onClick={listen}>
                <Icon name={demo ? 'pause' : 'sound'} />
                {demo ? 'Stop' : 'Hear part'}
              </button>
            )}
            <button
              disabled={!!result || demo}
              aria-pressed={flow.guides}
              onClick={act(() => flow.toggleGuides())}
            >
              <Icon name="piano" />
              {flow.guides ? 'Hide keys' : 'Show keys'}
            </button>
            {!performing && (
              <>
                {!isolated && (
                  <button
                    disabled={!!result}
                    aria-pressed={clock?.kind === 'pulse'}
                    onClick={pulse}
                  >
                    <Icon name="metronome" />
                    {clock?.kind === 'pulse' ? 'Stop click' : 'With beat'}
                  </button>
                )}
                {tempoControl}
                {!isolated && (
                  <button className="song-skip" onClick={() => jump(stage + 1)}>
                    {result ? 'Next' : 'Skip'} <Icon name="next" />
                  </button>
                )}
              </>
            )}
          </div>
          {!preview && !performing && <small role="status">{save}</small>}
        </div>
      )}
    </div>
  );
}
