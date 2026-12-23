import { Guide } from '../teaching/Classroom.tsx';
import { earLesson } from '../teaching/ear.ts';
import { useEffect, useState, type RefObject } from 'react';
import { names } from '../curriculum/patterns.ts';
import { useMidiState } from '../midi.ts';
import { useDailyLesson } from '../daily/lesson.ts';
import Icon from '../Icon.tsx';
import TakePlayer from '../daily/TakePlayer.tsx';
import { chapters, lessons, type EarPlan } from './lessons.ts';
import { clip, type Part } from './music.ts';
import { type Round, useEar } from './useEar.ts';
import { feedbackForKey } from './check.ts';
import { Levels } from './Levels.tsx';
import Keyboard from './Keyboard.tsx';

type Props = {
  round: Round;
  index: number;
  plan: EarPlan;
  choose: (n: number, preview?: boolean) => void;
  change: (next: Round) => void;
  visitRef: RefObject<string | undefined>;
};
type Flow = ReturnType<typeof useEar>;
const percent = (x: number) => Math.round(100 * x) + '%';

function sectionName(first: number, total: number) {
  return first + 1 === total ? 'Bar ' + total : 'Bars ' + (first + 1) + '–' + (first + 2);
}

// The envelope is deliberately independent of the recording. Length and
// vertical position must never disclose pitches or chord changes.
function Signal({ playing, fraction }: { playing: boolean; fraction: number }) {
  return (
    <svg className="ear-signal" viewBox="0 0 250 92" aria-hidden="true">
      {Array.from({ length: 49 }, (_, i) => {
        const height =
          2 +
          (4 + 31 * Math.sin(i * 0.082) ** 2) * (0.19 + 0.81 * Math.cos(i * 0.66) ** 2);
        return (
          <path
            key={i}
            d={'M' + (4 + i * 5) + ' ' + (46 - height) + 'v' + height * 2}
            strokeWidth="2.6"
            strokeLinecap="round"
            stroke={playing && i / 48 <= fraction ? 'var(--gold)' : 'currentColor'}
            opacity={0.36 + (0.6 * i) / 48}
          />
        );
      })}
    </svg>
  );
}

function Recap({
  round,
  plan,
  index,
  choose,
  change,
  flow,
  browse,
}: Props & { flow: Flow; browse: () => void }) {
  const daily = useDailyLesson();
  const { take, attempt, result, silent } = flow.report!;
  const { item, preview } = round;
  const { lesson } = item;
  const { saving, failed, exercise } = flow;
  const progress = plan.progress[index]!;
  const passed = attempt.result === 'pass';
  const clear = passed && progress.done;
  // In a daily session, a passed sound leads straight into the next one.
  const onward = passed && !progress.done;
  const full = exercise.part === 'full' && exercise.bar === undefined;
  const move =
    clear ||
    (preview &&
      full &&
      !silent &&
      !flow.assisted &&
      result.accuracy === 1 &&
      (result.timing ?? 1) >= 0.85);
  const next =
    move && index < lessons.length - 1
      ? clear && !plan.finished
        ? plan.next.index
        : index + 1
      : index;
  const weak = attempt.ear?.bar;
  const practice = weak !== undefined && !silent;
  const retry = () =>
    change({
      ...round,
      assisted: true,
      slow: true,
      bar: weak !== undefined && item.beats > 4 ? weak : round.bar,
    });
  const heading = silent
    ? 'No notes heard'
    : practice && !passed
      ? 'One sound to revisit'
      : clear
        ? 'Level cleared'
        : passed
          ? 'You got it by ear'
          : full
            ? 'Take complete'
            : 'Section complete';
  const steps = exercise.steps;
  const nextBar =
    round.bar === undefined ? undefined : round.bar + exercise.study.beats / 4;
  const more = nextBar !== undefined && nextBar < item.beats / 4 && !practice;
  const one = steps.length === 1;
  const reveal =
    round.bar !== undefined && item.beats > 4
      ? sectionName(round.bar, item.beats / 4)
      : item.reveal;
  const guided = flow.assisted && result.timing === undefined;
  const feedback =
    guided && result.accuracy === 1
      ? one
        ? 'Sing it once more, then try a fresh sound without help.'
        : 'You matched the phrase in practice. Try singing it back before you move on.'
      : result.cue;
  const caption =
    lesson.id === 'pulse'
      ? 'Tap on these counts'
      : steps.length <= 5
        ? steps.map((s) => names(s.keys, exercise.study)).join('  ·  ')
        : '';
  return (
    <div className="read-recap ear-recap">
      <small>
        {preview
          ? 'On-screen preview · Unsaved'
          : saving
            ? 'Saving…'
            : failed
              ? 'Save paused'
              : silent
                ? 'No take saved'
                : attempt.mode === 'guided'
                  ? 'MIDI · Practice'
                  : 'MIDI · Independent'}{' '}
        · Level {index + 1}
      </small>
      <h1>{heading}</h1>
      {!silent && (
        <>
          <div className="ear-answer">
            <h2>{reveal}</h2>
            {caption && <p>{caption}</p>}
          </div>
          <div className="read-metrics">
            <span>
              {one
                ? practice
                  ? 'Found on retry'
                  : flow.assisted
                    ? 'Found with help'
                    : 'First try'
                : guided
                  ? steps.length + ' moves practised'
                  : percent(result.accuracy) +
                    (result.timing === undefined ? ' first try' : ' correct')}
            </span>
            {result.timing !== undefined && <span>{percent(result.timing)} on time</span>}
            <span>
              {flow.listens} {flow.listens === 1 ? 'listen' : 'listens'}
            </span>
            {!preview && (
              <span>
                {Math.min(lesson.goal, progress.count)} of {lesson.goal} passes
              </span>
            )}
          </div>
        </>
      )}
      <p>
        {silent ? (
          'Check your keyboard and try again. Nothing was saved.'
        ) : (
          <>
            {practice && item.beats > 4 && <strong>Bar {weak + 1} · </strong>}
            {feedback}
          </>
        )}
      </p>
      {failed && (
        <div role="alert">
          Couldn’t save your take.{' '}
          <button onClick={() => void flow.persist(failed)}>Retry save</button>
        </div>
      )}
      {daily ? (
        <div className="read-buttons">
          {onward && (
            <button disabled={saving} className="primary" onClick={() => choose(index)}>
              Hear another <Icon name="arrow" />
            </button>
          )}
          <button
            disabled={saving}
            className={onward ? '' : 'primary'}
            onClick={daily.leave}
          >
            Continue daily {!onward && <Icon name="arrow" />}
          </button>
          {!onward && (
            <button disabled={saving} onClick={() => choose(index)}>
              New challenge
            </button>
          )}
          {practice && (
            <button disabled={saving} onClick={retry}>
              Try it slowly
            </button>
          )}
        </div>
      ) : (
        <div className="read-buttons">
          {practice && (
            <button disabled={saving} className={passed ? '' : 'primary'} onClick={retry}>
              <Icon name="repeat" />
              {item.beats > 4 ? 'Practise bar ' + (weak + 1) : 'Try it slowly'}
            </button>
          )}
          {more && (
            <button
              className="primary"
              disabled={saving}
              onClick={() =>
                change({ ...round, assisted: true, bar: nextBar, slow: flow.slow })
              }
            >
              Next · {sectionName(nextBar, item.beats / 4)} <Icon name="arrow" />
            </button>
          )}
          {!full && item.beats > 4 && (
            <button
              disabled={saving}
              onClick={() => change({ item, part: 'full', preview, assisted: true })}
            >
              Join the whole phrase
            </button>
          )}
          <button
            disabled={saving}
            className={more || (practice && !passed) ? '' : 'primary'}
            onClick={() => choose(next)}
          >
            {next !== index
              ? 'Next · ' + lessons[next]!.title
              : lesson.id === 'song'
                ? 'Full take'
                : lesson.id === 'transpose'
                  ? 'Try another key'
                  : 'New challenge'}{' '}
            <Icon name="arrow" />
          </button>
        </div>
      )}
      <p>
        {preview
          ? 'Connect MIDI to save your progress.'
          : flow.assisted
            ? 'This was practice. Try a fresh challenge without help to earn a pass.'
            : clear && index === lessons.length - 1
              ? 'Take this further with a recording you love. Find its melody, then its bass and chords.'
              : lesson.tip}
      </p>
      {!silent && (
        <details className="read-tools" open={practice}>
          <summary>Listen back</summary>
          <TakePlayer
            latest={take}
            latestLabel={{ title: 'Your take', detail: lesson.title }}
            example={{ label: 'Hear the target', notes: clip(exercise.answer, flow.bpm) }}
          />
        </details>
      )}
      {!daily && (
        <div className="read-buttons">
          <button onClick={browse} disabled={saving}>
            All levels
          </button>
          <a className="text-link" href="#/ear?lab">
            Use my own audio
          </a>
          <a className="text-link" href="#/">
            Finish for today <Icon name="arrow" size={15} />
          </a>
        </div>
      )}
    </div>
  );
}

function Tools({
  round,
  flow,
  change,
}: Pick<Props, 'round' | 'change'> & { flow: Flow }) {
  const { item, bar, part } = round;
  const { lesson } = item;
  const layered =
    item.answer.some((n) => n.part === 'left') &&
    item.answer.some((n) => n.part === 'melody');
  const solo =
    lesson.id === 'inside'
      ? 'middle voice'
      : lesson.id === 'top' || lesson.id === 'offbeat'
        ? 'melody'
        : lesson.id === 'bass'
          ? 'bass'
          : ['loop', 'colour', 'changes'].includes(lesson.id)
            ? 'chords'
            : undefined;
  const section = (patch: Partial<Round>) =>
    change({ ...round, assisted: true, slow: flow.slow, ...patch });
  return (
    <details className="read-tools">
      <summary>
        <Icon name="sliders" size={16} />{' '}
        {item.beats > 4 ? 'Practise in parts' : 'How to hear it'}
      </summary>
      <p>{lesson.tip}</p>
      <div className="read-buttons">
        {solo && flow.ready && (
          <button disabled={flow.busy} onClick={() => void flow.isolatePart()}>
            Hear the {solo} alone
          </button>
        )}
        {layered &&
          (['melody', 'left', 'full'] as Part[]).map((p) => (
            <button
              key={p}
              aria-pressed={p === part}
              onClick={() => section({ part: p })}
            >
              {p === 'left' ? 'Left hand' : p === 'melody' ? 'Melody' : 'Both hands'}
            </button>
          ))}
        {item.beats > 4 && (
          <label>
            Section
            <select
              aria-label="Section"
              value={bar ?? 'all'}
              onChange={(e) =>
                section({
                  bar: e.target.value === 'all' ? undefined : Number(e.target.value),
                })
              }
            >
              <option value="all">Whole score</option>
              {Array.from({ length: item.beats / 4 }, (_, i) => (
                <option key={i} value={i}>
                  {sectionName(i, item.beats / 4)}
                </option>
              ))}
            </select>
          </label>
        )}
        {flow.needsClick && (
          <button onClick={() => section({ untimed: true })}>
            Practise without the clock
          </button>
        )}
        {round.untimed && (
          <button
            onClick={() => section({ untimed: false, bar: undefined, part: 'full' })}
          >
            Bring back the click
          </button>
        )}
        {flow.ready && <button onClick={() => section({})}>Start over with help</button>}
      </div>
      <p>
        {lesson.limit
          ? 'For a pass, play without help within ' + lesson.limit + ' listens.'
          : 'For a pass, play from memory without listening.'}{' '}
        {lesson.bpm
          ? 'Aim for 90% notes and 85% on time at ' + lesson.bpm + ' bpm.'
          : 'Find every note on the first try.'}{' '}
        Screen practice stays unsaved.
      </p>
    </details>
  );
}

export default function Practice(props: Props) {
  const { round, index, plan, change, choose, visitRef } = props;
  const { item, preview, part, bar } = round;
  const { lesson } = item;
  const daily = useDailyLesson();
  const flow = useEar(round, visitRef);
  const {
    clock,
    ready,
    wrong,
    step,
    guide,
    hand,
    testing,
    needsClick,
    count,
    beat,
    paused,
    interrupted,
    report,
    error,
    busy,
    exercise,
    cursor,
  } = flow;
  const [map, browse] = useState(false);
  const device = useMidiState();
  const progress = plan.progress[index]!;
  useEffect(() => {
    if (report || paused || map) window.scrollTo(0, 0);
  }, [report, paused, map]);
  async function connect() {
    if (preview || !device.connectedInput) {
      if (!(await flow.prepare(false))) return;
      if (!preview && !interrupted) {
        flow.resume();
        return;
      }
      change({
        ...round,
        preview: false,
        assisted: (ready && lesson.limit > 0) || flow.assisted,
      });
    } else change({ ...round, preview: true });
  }
  if (map)
    return (
      <Levels
        plan={plan}
        current={index}
        choose={choose}
        close={() => {
          browse(false);
          if (paused && !interrupted && (preview || device.connectedInput)) flow.resume();
        }}
      />
    );
  if (report) return <Recap {...props} flow={flow} browse={() => browse(true)} />;
  if (paused)
    return (
      <div className="read-recap">
        <small>Ear training · {lesson.title}</small>
        <h1>Take a breath</h1>
        <p>
          {interrupted
            ? 'The clock stopped. Start a new challenge or practise the same music.'
            : ready
              ? 'Your place is saved for this break. Continue in practice mode.'
              : 'Play the example when you’re ready.'}
        </p>
        <div className="read-buttons">
          {!preview && !device.connectedInput ? (
            <button className="primary" onClick={() => void connect()}>
              Reconnect MIDI
            </button>
          ) : (
            <button
              className="primary"
              onClick={() => (interrupted ? choose(index) : flow.resume())}
            >
              {interrupted ? 'New challenge' : 'Resume'}
            </button>
          )}
          {interrupted && (
            <button onClick={() => change({ ...round, assisted: true })}>
              Practise this one
            </button>
          )}
          {!daily && !preview && (
            <button onClick={() => change({ ...round, preview: true })}>
              Play on screen
            </button>
          )}
          {!daily && <button onClick={() => browse(true)}>All levels</button>}
        </div>
        {error && <p role="alert">{error}</p>}
      </div>
    );

  const listening = !!clock && !testing;
  const click = needsClick && ready && !clock;
  const notes = exercise.steps.length;
  const firstKey = lesson.id === 'direction' || lesson.id === 'skip';
  const barLabel =
    item.beats > 4 ? 'Bar ' + ((bar ?? 0) + Math.floor(step.at / 4) + 1) + ' · ' : '';
  const tapGuide = lesson.id === 'pulse' && flow.show;
  const next =
    step.keys.length > 1
      ? preview
        ? 'Tap each note of the chord'
        : 'Play the chord together'
      : lesson.id === 'pulse'
        ? 'Repeat the taps on C4'
        : notes === 1
          ? 'Find the note'
          : 'Play it back';
  const headline = busy
    ? 'Preparing the piano…'
    : count
      ? 'Start in ' + count
      : testing
        ? 'Beat ' + ((Math.floor(beat) % 4) + 1) + ' of 4'
        : listening
          ? clock.kind === 'hint' || clock.kind === 'compare'
            ? 'Listen closely'
            : 'Listen and hum'
          : click
            ? 'Four clicks, then play'
            : !ready
              ? 'Listen first'
              : guide.length
                ? 'Play ' + names(guide, exercise.study)
                : wrong !== undefined
                  ? 'Try once more'
                  : next;
  const cue =
    part === 'melody'
      ? 'Listen to the tune, then play the melody on its own.'
      : part === 'left'
        ? 'Pick out the low notes. Play the left hand on its own.'
        : lesson.cue;
  const detail = testing
    ? count
      ? lesson.id === 'pulse'
        ? 'Get ready to tap C4.'
        : 'Come in after four clicks.'
      : 'Keep going through slips.'
    : listening
      ? clock.kind === 'compare'
        ? 'Your note first, then the target.'
        : tapGuide
          ? 'Tap on ' + item.reveal
          : 'Wait for the sound to finish.'
      : !ready
        ? cue
        : wrong !== undefined && !guide.length
          ? feedbackForKey(exercise, cursor, wrong)
          : tapGuide
            ? 'Tap C4 on ' + item.reveal + '. Count 1, 2, 3, 4.'
            : click
              ? flow.bpm + ' bpm · Sing it once before you start.'
              : guide.length
                ? 'Follow the light. This take is practice.'
                : lesson.id === 'direction'
                  ? 'Move one white key left or right from the purple key.'
                  : cue;
  const extra = flow.listens >= lesson.limit;
  const action = listening
    ? 'Stop'
    : click
      ? 'Start count-in'
      : !lesson.limit
        ? 'Hear it with help'
        : extra && !flow.assisted
          ? 'Replay with help'
          : flow.listens
            ? 'Listen again'
            : 'Listen';
  const at =
    bar === undefined || item.beats === 4 ? '' : ' · ' + sectionName(bar, item.beats / 4);
  const target = part === 'full' ? '' : part === 'left' ? ' · Left hand' : ' · Melody';
  return (
    <>
      <div className="read-top">
        <span>
          Ear training <i /> Level {index + 1} of {lessons.length}
        </span>
        {!daily && !clock && (
          <button
            onClick={() => {
              flow.interrupt();
              browse(true);
            }}
          >
            All levels <Icon name="next" size={15} />
          </button>
        )}
        <button onClick={flow.interrupt}>
          <Icon name="pause" size={15} /> Pause
        </button>
      </div>
      <div className="read-head ear-head">
        <div>
          <small>
            {chapters[Math.floor(index / 5)]}
            {at}
            {target}
          </small>
          <h1>{lesson.title}</h1>
        </div>
        <span>
          {flow.assisted
            ? 'Practice mode'
            : preview
              ? 'On-screen practice'
              : progress.done
                ? 'Review'
                : progress.count + ' / ' + lesson.goal + ' passes'}
        </span>
      </div>
      {!clock && !busy && (!ready || flow.assisted) && !hand.cursor && (
        <Guide
          id={'ear/' + lesson.id}
          preview={preview}
          cue="Listen together with a different example."
          build={() => earLesson(item)}
        />
      )}
      <div className="ear-player" data-playing={!!clock}>
        <div className="ear-meta">
          <span>
            <Icon name="piano" size={16} />
            {item.anchor}
          </span>
          <span>
            {flow.slow ? 'Slow · ' : ''}
            {!lesson.limit
              ? 'From memory'
              : flow.listens + ' / ' + lesson.limit + ' listens'}
          </span>
        </div>
        <div className="ear-stage">
          <Signal playing={!!clock} fraction={flow.fraction} />
          <button
            disabled={busy || testing}
            className="ear-play"
            aria-label={testing ? 'Playing' : action}
            onClick={() => (click ? void flow.begin() : void flow.listen())}
          >
            {testing ? (
              <strong>{count || (Math.floor(beat) % 4) + 1}</strong>
            ) : (
              <Icon name={listening ? 'pause' : click ? 'metronome' : 'play'} size={29} />
            )}
            {!testing && <span>{action}</span>}
          </button>
          <Signal playing={!!clock} fraction={flow.fraction} />
        </div>
        <div className="ear-instruction" role="status">
          <h2>{headline}</h2>
          <p>{detail}</p>
        </div>
        {clock && (
          <div className="ear-progress" style={{ width: 100 * flow.fraction + '%' }} />
        )}
      </div>
      <div className="ear-strip">
        <span>
          {ready && !clock
            ? notes > 1
              ? barLabel + 'Move ' + (cursor + 1) + ' of ' + notes
              : 'Your turn'
            : testing
              ? count
                ? 'Get ready'
                : barLabel + 'Play'
              : 'Listen · Hum · Play'}
        </span>
        {ready && !clock && notes > 1 && notes <= 10 && (
          <div className="ear-dots" aria-hidden="true">
            {exercise.steps.map((s, i) => (
              <i key={s.at} data-current={i === cursor} data-done={i < cursor} />
            ))}
          </div>
        )}
        {!clock && (
          <div className="read-buttons">
            {click && (
              <button disabled={busy} onClick={() => void flow.listen()}>
                {extra ? 'Replay with help' : 'Listen again'}
              </button>
            )}
            {wrong !== undefined && (
              <button disabled={busy} onClick={flow.compare}>
                Compare
              </button>
            )}
            {wrong === undefined && (
              <button disabled={busy} aria-pressed={flow.slow} onClick={flow.toggleSpeed}>
                {flow.slow ? 'Normal speed' : 'Slow down'}
              </button>
            )}
            {ready && (
              <button disabled={busy} onClick={flow.hint}>
                {flow.show ? 'Hide hint' : 'Show a hint'}
              </button>
            )}
          </div>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      <Keyboard
        preview={preview}
        range={item.range}
        play={flow.play}
        guide={guide}
        reference={firstKey ? item.prompt[0]!.pitch : undefined}
        selected={hand.selected}
        disabled={!!clock || busy}
        connect={() => void connect()}
      />
      {!clock && (
        <>
          <div className="read-footer">
            <Tools flow={flow} round={round} change={change} />
            <button onClick={() => choose(index)}>
              <Icon name="repeat" size={15} /> New challenge
            </button>
          </div>
          {!daily && (
            <div className="ear-links">
              {plan.review && plan.review.index !== index && (
                <button onClick={() => choose(plan.review!.index)}>
                  Review · {plan.review.lesson.title}
                </button>
              )}
              <a className="text-link" href="#/ear?lab">
                <Icon name="waveform" size={16} /> Practise with your own audio{' '}
                <Icon name="arrow" size={15} />
              </a>
            </div>
          )}
        </>
      )}
    </>
  );
}
