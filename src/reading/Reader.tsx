import { slips } from '../teaching/diagnosis.ts';
import { Guide } from '../teaching/Classroom.tsx';
import { correction } from '../teaching/lesson.ts';
import { readingLesson } from '../teaching/reading.ts';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react';
import Instrument from '../first/Instrument.tsx';
import { useDailyLesson } from '../daily/lesson.ts';
import Icon from '../Icon.tsx';
import LeanNote from '../keyboard/LeanNote.tsx';
import TakePlayer from '../daily/TakePlayer.tsx';
import { keyboardFor } from '../curriculum/check.ts';
import { names } from '../curriculum/patterns.ts';
import { useMidiState } from '../midi.ts';
import { barOf } from './check.ts';
import { bands, levels, goal, type readingPlan } from './levels.ts';
import { example, type Part, type Score } from './music.ts';
import Sheet from './Sheet.tsx';
import type { Round } from './Reading.tsx';
import { useRead } from './useRead.ts';

type Props = {
  round: Round;
  plan: ReturnType<typeof readingPlan>;
  index: number;
  change: (next: Round) => void;
  choose: (index: number, fresh?: boolean, speed?: number, preview?: boolean) => void;
  visit: RefObject<string | undefined>;
  browsing: boolean;
  openMap: (resume?: () => void) => void;
};

function teach(score: Score, i: number) {
  const { level } = score.page;
  const step = score.steps[i]!;
  if (level.id === 'middle') {
    return step.keys[0] === 60
      ? 'Middle C sits on the little line below the staff. Find the white key just left of two black keys near the middle.'
      : step.keys[0] === 62
        ? 'D sits just under the bottom line. It’s the white key between the two black keys.'
        : 'E sits on the bottom line. Play the white key just right of the two black keys.';
  }
  if (i === 0) return level.cue;
  if (['steps', 'skips', 'low', 'bass'].includes(level.id)) {
    const difference = step.keys[0]! - score.steps[i - 1]!.keys[0]!;
    return difference === 0
      ? 'Same height. Lift and play the same key again.'
      : (Math.abs(difference) > 2 ? 'Skip one white key' : 'Move one white key') +
          (difference > 0
            ? ' to the right. The note went up.'
            : ' to the left. The note went down.');
  }
  return level.cue;
}

// Translate the current symbol into one action while learning. Timing
// stays off until the pianist asks for the click or starts a first read.
function rhythmCue(score: Score, cursor: number) {
  const step = score.steps[cursor]!;
  const note = score.sounds.find((n) => n.at === step.at);
  if (!note) return '';
  const rest = score.marks.some(
    (m) =>
      !m.names.length &&
      m.length === 4 &&
      (m.bar - score.start) * score.page.meter + m.tick / score.page.unit ===
        note.at + note.duration
  );
  const duration =
    score.page.unit === 6
      ? note.duration === 1
        ? '1 click'
        : Math.round(note.duration * 3) + ' of 3 subdivisions'
      : note.duration === 0.25
        ? '¼ beat'
        : note.duration === 0.5
          ? '½ beat'
          : note.duration === 1
            ? '1 beat'
            : note.duration === 1.5
              ? '1½ beats'
              : note.duration + ' beats';
  return (
    duration +
    (rest ? ' · Rest 1 beat' : '') +
    ' · ' +
    (cursor + 1) +
    ' of ' +
    score.steps.length
  );
}

const pct = (n: number) => Math.round(n * 100) + '%';
function Recap({
  round,
  plan,
  index,
  choose,
  change,
  openMap,
  read,
}: Props & { read: ReturnType<typeof useRead> }) {
  const daily = useDailyLesson();
  const { feedback, take, pass, silent, timed } = read.report!;
  const { score, saving, failed, bpm } = read;
  const { fresh, preview, page } = round;
  const { level } = page;
  const { trouble, clear } = feedback;
  const progress = plan.progress[index]!;
  const cleared = pass && progress.done;
  // In a daily session, a passed page leads straight into the next one.
  const onward = pass && !progress.done;
  const reviewComplete = cleared && plan.next.index !== index + 1 && !plan.finished;
  const canAdvance = cleared || (preview && fresh && clear);
  const slow = timed && bpm < level.bpm;
  const last = index === levels.length - 1;
  const bar = trouble === undefined ? undefined : barOf(score, trouble);
  const compare = preview && timed;
  const nextSpeed = slow
    ? Math.min(level.bpm, bpm + 6)
    : round.bar !== undefined && level.bpm
      ? level.bpm
      : bpm;
  const next = () =>
    reviewComplete
      ? choose(plan.next.index, !!plan.next.count)
      : canAdvance && !last
        ? choose(index + 1)
        : choose(index, true, nextSpeed);
  const nextTitle = reviewComplete
    ? 'Continue · ' + plan.next.level.title
    : canAdvance && !last
      ? 'Next · ' + levels[index + 1]!.title
      : slow
        ? 'New read · ' + nextSpeed + ' bpm'
        : 'Try a fresh score';
  const heading = silent
    ? 'No notes heard'
    : compare
      ? 'Playthrough complete'
      : cleared
        ? 'Level cleared'
        : pass
          ? 'First read passed'
          : !clear
            ? 'One spot to practise'
            : fresh
              ? 'Read complete'
              : round.bar !== undefined
                ? 'Bar complete'
                : 'Ready for a first read';
  const detail = silent
    ? 'Check your keyboard and start again. Nothing was saved.'
    : slow && clear && !preview
      ? 'That felt steady. Build toward ' + level.bpm + ' bpm on a new score.'
      : feedback.cue;
  return (
    <div className="read-recap">
      <small>
        {preview
          ? 'On-screen preview · Unsaved'
          : saving
            ? 'Saving…'
            : failed
              ? 'Save paused'
              : silent
                ? 'No take saved'
                : fresh
                  ? 'MIDI · First read'
                  : 'MIDI · Practice'}{' '}
        · Level {index + 1}
      </small>
      <h1>{heading}</h1>
      {!silent && !compare && (
        <div className="read-metrics">
          <span>{pct(feedback.accuracy)} notes</span>
          {feedback.pulse !== undefined && <span>{pct(feedback.pulse)} on time</span>}
          {timed && <span>{bpm} bpm</span>}
          {!preview && (
            <span>
              {Math.min(progress.count, goal)} of {goal} passes
            </span>
          )}
        </div>
      )}
      <p>
        {bar !== undefined && !silent && <strong>Bar {bar + 1} · </strong>}
        {detail}
      </p>
      {!preview && !silent && <LeanNote ms={feedback.lean} />}
      {!silent && !compare && !pass && trouble !== undefined && (
        <Guide
          id={'reading/' + level.id}
          auto={false}
          preview={preview}
          cue="Unpack this change on the finished page."
          problem={
            feedback.problem ??
            slips(score.steps, take.notes, read.hand.targets) ?? { at: trouble }
          }
          build={() => readingLesson(score, bpm, trouble)}
        />
      )}
      {failed && (
        <div role="alert">
          Couldn’t save this take.{' '}
          <button onClick={() => void read.persist(failed)}>Retry save</button>
        </div>
      )}
      {bar !== undefined && !silent && (
        <Sheet score={score} bar={bar} active={score.steps[trouble!]!.at} />
      )}
      {daily ? (
        <div className="read-buttons">
          {onward && (
            <button
              className="primary"
              disabled={saving}
              onClick={() => choose(index, true, nextSpeed)}
            >
              Read another <Icon name="arrow" />
            </button>
          )}
          <button
            className={onward ? '' : 'primary'}
            disabled={saving}
            onClick={daily.leave}
          >
            Continue daily {!onward && <Icon name="arrow" />}
          </button>
          {!onward && (
            <button disabled={saving} onClick={() => choose(index, true, nextSpeed)}>
              New score
            </button>
          )}
          {bar !== undefined && !silent && (
            <button
              disabled={saving}
              onClick={() =>
                change({ ...round, bar, fresh: false, bpm: Math.max(36, bpm - 12) })
              }
            >
              Practise bar {bar + 1}
            </button>
          )}
        </div>
      ) : (
        <div className="read-buttons">
          {bar !== undefined && !silent && (
            <button
              disabled={saving}
              className={clear ? '' : 'primary'}
              onClick={() =>
                change({ ...round, bar, fresh: false, bpm: Math.max(36, bpm - 12) })
              }
            >
              <Icon name="repeat" /> Practise bar {bar + 1}
            </button>
          )}
          <button
            className={bar === undefined || clear || silent ? 'primary' : ''}
            disabled={saving}
            onClick={next}
          >
            {nextTitle} <Icon name="arrow" />
          </button>
          {fresh && (
            <button
              disabled={saving}
              onClick={() => change({ ...round, fresh: false, bpm })}
            >
              Learn this score
            </button>
          )}
          {round.bar !== undefined && (
            <button
              onClick={() => change({ ...round, bar: undefined, fresh: false, bpm })}
              disabled={saving}
            >
              Play whole score
            </button>
          )}
          {fresh && !clear && !preview && level.bpm > 0 && bpm > 36 && (
            <button
              disabled={saving}
              onClick={() => choose(index, true, Math.max(36, bpm - 12))}
            >
              Slower first read
            </button>
          )}
        </div>
      )}
      {preview ? (
        <p>Connect MIDI to save first reads and check timing.</p>
      ) : last && cleared ? (
        <p>
          Keep your reading fresh with new keys here and unfamiliar printed music at the
          piano.
        </p>
      ) : (
        !cleared && (
          <p>
            Pass {goal} different first reads
            {level.bpm ? ' at ' + level.bpm + ' bpm or faster' : ''} to clear this level.
          </p>
        )
      )}
      {!silent && (
        <details className="read-tools">
          <summary>Listen back</summary>
          <TakePlayer
            latest={take}
            latestLabel={{ title: 'Your take', detail: level.title }}
            example={{ label: 'Hear the score', notes: example(score, bpm) }}
          />
        </details>
      )}
      {!daily && (
        <div className="read-buttons">
          <button onClick={() => openMap()} disabled={saving}>
            All levels
          </button>
          <a href="#/" className="text-link">
            Finish for today <Icon name="arrow" size={15} />
          </a>
        </div>
      )}
    </div>
  );
}

export default function Reader(props: Props) {
  const { round, plan, index, change, choose, openMap, visit } = props;
  const { page, preview, fresh, part, bar } = round;
  const { level, meter } = page;
  const device = useMidiState();
  const daily = useDailyLesson();
  const read = useRead(round, visit);
  const {
    score,
    hand,
    bpm,
    tempo,
    wrong,
    paused,
    abandoned,
    clock,
    report,
    error,
    busy,
    beat,
    listening,
    running,
    needsPulse,
    count,
    cursor,
    step,
    position,
  } = read;
  const board = useMemo(() => keyboardFor(score.study), [score]);
  const [hints, guide] = useState<'auto' | 'on' | 'off'>('auto');
  const [fade, setFade] = useState(false);
  const [marker, setMarker] = useState(!(level.id === 'concert' && fresh && !preview));
  const [scan, look] = useState(0);
  const desk = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Bring the score back into view after starting from the lower toolbar.
    const area = desk.current;
    if (clock && area) area.scrollIntoView({ block: 'nearest' });
    if (report || paused) window.scrollTo(0, 0);
  }, [clock, report, paused]);
  const visible =
    !fresh &&
    (listening ||
      hints === 'on' ||
      (hints === 'auto' && (cursor < 3 || wrong !== undefined)));
  const progress = plan.progress[index]!;
  const grand = page.staves.length > 1 && part === 'both';
  const handName = grand
    ? 'Both hands'
    : (part === 'both' ? page.staves[0] : part) === 'bass'
      ? 'Bass · Left hand'
      : 'Treble · Right hand';
  const lesson =
    bar !== undefined
      ? 'Bar ' + (bar + 1) + ' practice'
      : fresh
        ? 'First read'
        : 'Guided';
  const guideKeys = visible ? step.keys.filter((k) => !hand.selected.includes(k)) : [];
  const zoom = needsPulse && !clock;
  const location = zoom ? scan : position;
  const active =
    zoom || count || (running && !marker)
      ? undefined
      : clock &&
          beat >= 0 &&
          !score.sounds.some((n) => n.at <= beat && n.at + n.duration > beat)
        ? undefined
        : step.at;
  const tip = fresh
    ? needsPulse
      ? !marker
        ? 'Read without a marker. Scan the key and keep your eyes a beat ahead.'
        : 'Scan the key and the first shape. Keep going through slips.'
      : 'Read left to right without hints. Take your time.'
    : !visible && index < 5
      ? level.tip
      : teach(score, cursor);
  const playKeys = names(guideKeys, score.study);
  const practice = (patch: Partial<Round> = {}) =>
    change({ ...round, bpm, fresh: false, ...patch });
  async function connect() {
    if (!(await read.prepare(false))) return;
    if (!preview && !abandoned) read.resume();
    else if (fresh) choose(index, true, bpm, false);
    else practice({ preview: false });
  }
  if (props.browsing) return null;
  if (report) return <Recap {...props} read={read} />;
  if (paused)
    return (
      <div className="read-recap">
        <small>Sight-reading · Level {index + 1}</small>
        <h1>Take a breath</h1>
        <p>
          {abandoned
            ? 'The clock stopped. Start a new first read or practise this score.'
            : 'Your place is saved for this break.'}
        </p>
        <div className="read-buttons">
          {!preview && !device.connectedInput ? (
            <button className="primary" onClick={() => void connect()}>
              Reconnect MIDI
            </button>
          ) : (
            <button
              className="primary"
              onClick={() => (abandoned ? choose(index, true, bpm) : read.resume())}
            >
              {abandoned ? 'New first read' : 'Resume'}
            </button>
          )}
          {abandoned && <button onClick={() => practice()}>Practise this score</button>}
          {!daily && !preview && (
            <button onClick={() => practice({ preview: true })}>Play on screen</button>
          )}
          {!daily && <button onClick={() => openMap()}>All levels</button>}
        </div>
        {error && <p role="alert">{error}</p>}
      </div>
    );
  const prompt = busy
    ? 'Preparing piano…'
    : listening
      ? 'Listen and follow'
      : count
        ? 'Start in ' + count
        : running
          ? 'Beat ' + ((Math.floor(beat) % meter) + 1) + ' of ' + meter
          : needsPulse
            ? meter + ' clicks, then play'
            : wrong !== undefined
              ? 'You played ' + names([wrong], score.study)
              : visible
                ? 'Play ' + playKeys
                : step.keys.length > 1
                  ? 'Play the stack'
                  : 'Play the marked note';
  const helper = running
    ? 'Keep counting'
    : listening
      ? 'Follow the shape'
      : needsPulse
        ? bpm + ' bpm · Target ' + level.bpm
        : wrong !== undefined
          ? visible
            ? 'Try ' + playKeys
            : 'Check the height and try again.'
          : preview && step.keys.length > 1
            ? 'Tap each key in the stack'
            : cursor === 0 && !fresh
              ? 'The score waits for you'
              : !fresh && !grand && level.bpm
                ? rhythmCue(score, cursor)
                : cursor + 1 + ' of ' + score.steps.length + ' moves';
  return (
    <>
      <div className="read-top">
        <span>
          Sight-reading <i /> Level {index + 1} of {levels.length}
        </span>
        {!daily && !clock && (
          <button
            onClick={() => {
              read.interrupt();
              openMap(read.resume);
            }}
          >
            All levels <Icon name="next" size={15} />
          </button>
        )}
        <button onClick={read.interrupt}>
          <Icon name="pause" size={15} /> Pause
        </button>
      </div>
      <div className="read-head">
        <div>
          <small>
            {bands[Math.floor(index / 6)]} · {lesson}
          </small>
          <h1>{level.title}</h1>
        </div>
        {!clock && (
          <div className="segmented" aria-label="Reading mode">
            <button
              className={!fresh ? 'active' : ''}
              aria-pressed={!fresh}
              onClick={() => fresh && practice()}
            >
              Learn
            </button>
            <button
              className={fresh ? 'active' : ''}
              aria-pressed={fresh}
              onClick={() => !fresh && choose(index, true, bpm)}
            >
              First read
            </button>
          </div>
        )}
      </div>
      {!fresh && !clock && !busy && (
        <Guide
          id={'reading/' + level.id}
          preview={preview}
          help={wrong !== undefined}
          problem={wrong !== undefined ? { at: cursor, played: [wrong] } : undefined}
          auto={!cursor}
          cue="See how the printed notes line up with the keys."
          before={() => hand.suspend(performance.now())}
          after={() => hand.resume(performance.now())}
          build={() =>
            readingLesson(score, bpm, cursor || wrong !== undefined ? cursor : undefined)
          }
        />
      )}
      <p className="read-tip" aria-live="polite">
        {wrong !== undefined && !fresh && visible && guideKeys.length
          ? correction(wrong, guideKeys, score.study)
          : tip}
      </p>
      <div className="read-desk" ref={desk}>
        <div className="read-paper">
          <div className="read-caption">
            <span>{handName}</span>
            {level.bpm > 0 && (
              <span>
                {page.key} · {meter === 2 ? '6/8' : meter + '/4'}
              </span>
            )}
            <span>
              Bar {location + 1} of {level.bars}
            </span>
          </div>
          <Sheet score={score} bar={location} active={active} fade={fade} />
          {zoom && score.bars > 2 && (
            <div className="read-scan">
              <button
                aria-label="Scan previous bar"
                disabled={scan === 0}
                onClick={() => look(scan - 1)}
              >
                <Icon name="previous" size={15} />
              </button>
              Scan score
              <button
                aria-label="Scan next bar"
                disabled={scan === score.bars - 1}
                onClick={() => look(scan + 1)}
              >
                <Icon name="next" size={15} />
              </button>
            </div>
          )}
          <div
            className="read-track"
            style={{
              width:
                (clock
                  ? Math.max(0, Math.min(100, (100 * beat) / score.study.beats))
                  : (100 * cursor) / score.steps.length) + '%',
            }}
          />
        </div>
        <div className="read-coach">
          <div
            role="status"
            className={wrong !== undefined && !clock ? 'read-wrong' : ''}
          >
            <strong>{prompt}</strong>
            <span>{helper}</span>
          </div>
          {!running && (
            <div className="read-buttons">
              {needsPulse ? (
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => void read.begin()}
                >
                  <Icon name="play" size={16} /> Start count-in
                </button>
              ) : fresh ? (
                <button onClick={() => practice()}>Show me how</button>
              ) : (
                <>
                  <button disabled={busy} onClick={() => void read.listen()}>
                    <Icon name={listening ? 'pause' : 'sound'} size={17} />
                    {listening ? 'Stop' : 'Listen'}
                  </button>
                  {!listening && (
                    <button
                      aria-pressed={visible}
                      onClick={() => guide(visible ? 'off' : 'on')}
                    >
                      {visible ? 'Hide keys' : 'Show keys'}
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="read-board" style={{ '--whites': board.whites } as CSSProperties}>
        <Instrument
          preview={preview}
          onKey={read.play}
          selected={hand.selected}
          guide={guideKeys}
          range={board.range}
          bindings={board.bindings}
          caption={preview ? 'Screen · Unsaved' : 'MIDI · Listening'}
        >
          {daily ? (
            'Daily practice'
          ) : preview ? (
            <button disabled={busy || !!clock} onClick={() => void connect()}>
              {device.connectedInput ? 'Use connected MIDI' : 'Connect MIDI'}{' '}
              <Icon name="cable" size={15} />
            </button>
          ) : progress.done ? (
            'Level cleared'
          ) : (
            progress.count + ' / ' + goal + ' first reads passed'
          )}
        </Instrument>
      </div>
      {!clock && (
        <>
          <div className="read-footer">
            <details className="read-tools">
              <summary>
                <Icon name="sliders" size={16} /> Practice tools · {bpm} bpm
              </summary>
              <div className="read-buttons">
                <label>
                  Tempo{' '}
                  <input
                    type="range"
                    min="36"
                    max="132"
                    step="2"
                    value={bpm}
                    onChange={(e) => tempo(Number(e.target.value))}
                  />{' '}
                  {bpm} bpm
                </label>
                <button onClick={() => tempo(level.bpm || 60)}>Reset tempo</button>
                {needsPulse && (
                  <button
                    aria-pressed={marker}
                    onClick={() => {
                      setMarker(!marker);
                      setFade(false);
                    }}
                  >
                    Note marker {marker ? 'on' : 'off'}
                  </button>
                )}
                <button
                  aria-pressed={fade}
                  onClick={() => {
                    setFade(!fade);
                    setMarker(true);
                  }}
                >
                  Fade past notes {fade ? 'on' : 'off'}
                </button>
                {!fresh &&
                  page.staves.length === 2 &&
                  level.id !== 'switch' &&
                  level.id !== 'ledger' &&
                  (['bass', 'treble', 'both'] as Part[]).map((p) => (
                    <button
                      key={p}
                      aria-pressed={p === part}
                      onClick={() => practice({ part: p })}
                    >
                      {p === 'bass'
                        ? 'Left hand'
                        : p === 'treble'
                          ? 'Right hand'
                          : 'Both hands'}
                    </button>
                  ))}
                {!fresh && <button onClick={() => practice()}>Start over</button>}
                {!needsPulse && cursor === 0 && (
                  <button disabled={busy} onClick={() => void read.begin()}>
                    Play to the click
                  </button>
                )}
                {!daily && !preview && (
                  <button onClick={() => practice({ preview: true })}>
                    Play on screen
                  </button>
                )}
              </div>
              <p>{level.tip}</p>
              <p>
                {preview
                  ? 'Tap a key or type its shortcut. MIDI saves your progress and checks rhythm.'
                  : 'Pass three fresh scores per level. Slower reads and learnt scores stay in practice.'}
              </p>
            </details>
            <button onClick={() => choose(index, fresh, bpm)}>
              <Icon name="repeat" size={15} />
              New score
            </button>
          </div>
          {!daily && plan.due && plan.due.index !== index && (
            <button className="read-review" onClick={() => choose(plan.due!.index, true)}>
              Due for review · {plan.due.level.title}
              <Icon name="arrow" size={16} />
            </button>
          )}
        </>
      )}
    </>
  );
}
