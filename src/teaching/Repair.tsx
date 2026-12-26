import { useEffect, useRef, useState } from 'react';
import { session, type ClipNote } from '../audio/index.ts';
import { CoachingTurn, type Result } from './turn.ts';
import { keyboardRange } from '../curriculum/check.ts';
import { midi, useMidiState } from '../midi.ts';
import Instrument, { type KeyInput } from '../first/Instrument.tsx';
import { useAudition } from '../song/useAudition.ts';
import { store } from '../store/index.ts';
import { keyName } from '../theory.ts';
import {
  bridge,
  concerns,
  refocus,
  exercise,
  model,
  type Concern,
  type Observations,
  type Spot,
} from './diagnosis.ts';
import { compare, latest, remember, type Check, type Outcome } from './returns.ts';
import type { Step } from './lesson.ts';
import './repair.css';
import '../first/first.css';

type Phase = 'input' | 'why' | 'drill' | 'connect' | 'check' | 'review' | 'rest';

function Evidence({
  prior,
  current,
  kind,
}: {
  prior?: Observations;
  current: Observations;
  kind: Concern;
}) {
  const lines = compare(kind, prior, current);
  return (
    <details className="repair-more">
      <summary>What MIDI picked up</summary>
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
      <p>
        Spacing compares intervals to the written rhythm at your own pace. Arrows compare
        two tries of the same phrase.
      </p>
      <p>
        {current.balance === undefined
          ? 'No usable velocity contrast. '
          : 'Velocity is a clue to touch. '}
        {current.lifts === undefined
          ? 'No pedal signal. '
          : current.down
            ? 'The last pedal signal was down. '
            : ''}
        Listen for balance and clarity. A teacher can check finger choice and movement.
      </p>
    </details>
  );
}

// Mount only while listening. A fresh player owns each turn. Never carry
// held notes, demo events or a half chord across a pause or device switch.
function Player({
  steps,
  screen,
  blind,
  done,
  stop,
}: {
  steps: Step[];
  screen: boolean;
  blind: boolean;
  done: (result: Result) => void;
  stop: () => void;
}) {
  const device = useMidiState().connectedInput?.id;
  const [turn] = useState(() => new CoachingTurn(steps, screen, blind, device));
  const { hand } = turn;
  const [, paint] = useState(0);
  const target = steps[hand.cursor];
  const msg = turn.message;
  const pitches = steps.flatMap((s) => s.keys);
  const board = keyboardRange(Math.min(...pitches), Math.max(...pitches));
  const visible = !blind && target;
  const guide = visible ? target.keys.filter((k) => !hand.selected.includes(k)) : [];
  useEffect(() => {
    if (screen) return;
    return midi.subscribe((e) => turn.pedal(e));
  }, [screen, turn]);
  function key(input: KeyInput) {
    const result = turn.play(input);
    if (result) done(result);
    else paint((i) => i + 1);
  }
  return (
    <>
      <div className="repair-line" aria-label="Phrase progress">
        {steps.map((s, i) => (
          <span
            data-past={i < hand.cursor}
            aria-current={i === hand.cursor ? 'step' : undefined}
            key={i}
          >
            <small>{i + 1}</small>
            {blind ? '•' : s.keys.map(keyName).join(' + ')}
          </span>
        ))}
      </div>
      <Instrument
        preview={screen}
        onKey={key}
        range={board.range}
        bindings={board.bindings}
        guide={guide}
        selected={hand.selected}
        showBindings={screen}
        caption={screen ? 'Screen practice · Unsaved' : 'MIDI · Practice only'}
      >
        <span aria-live="polite">
          {!target
            ? 'Let the keys rise'
            : msg ||
              (blind
                ? 'No lights · Play at your own pace'
                : guide.length
                  ? 'Play ' + guide.map(keyName).join(' + ')
                  : 'Release the previous shape')}
        </span>
      </Instrument>
      <button className="quiet" onClick={stop}>
        Pause this try
      </button>
    </>
  );
}

// A close-up of the two shapes, including black keys and the direction
// of travel. A ring marks the departure and a filled dot the destination.
function Landing({ spot }: { spot: Spot }) {
  const { steps, focus } = spot;
  const from = steps[focus - 1]?.keys ?? [],
    to = steps[focus]!.keys;
  const low = Math.max(21, Math.min(...from, ...to) - 3),
    high = Math.min(108, Math.max(...from, ...to) + 3);
  const black = (n: number) => [1, 3, 6, 8, 10].includes(n % 12);
  // Always show complete groups of two or three black keys.
  let start = low,
    end = high;
  while (start > 21 && start % 12 !== 0 && start % 12 !== 5) start--;
  while (end < 108 && end % 12 !== 4 && end % 12 !== 11) end++;
  const keys = Array.from({ length: end - start + 1 }, (_, i) => start + i);
  const white = keys.filter((n) => !black(n));
  const left = (n: number) => white.filter((w) => w < n).length * 32;
  return (
    <div className="repair-land">
      <svg
        viewBox={'0 0 ' + white.length * 32 + ' 107'}
        role="img"
        aria-label={
          from.length
            ? 'From ' +
              from.map(keyName).join(' and ') +
              ' to ' +
              to.map(keyName).join(' and ')
            : 'Find ' + to.map(keyName).join(' and ')
        }
      >
        {[...white, ...keys.filter(black)].map((n) => {
          const b = black(n),
            x = left(n) + (b ? 0 : 16),
            y = b ? 44 : 81;
          return (
            <g key={n}>
              <rect
                x={x - (b ? 10 : 15)}
                width={b ? 20 : 30}
                height={b ? 60 : 106}
                fill={b ? '#191827' : '#ebe6db'}
                rx="3"
              />
              {from.includes(n) && (
                <circle
                  cx={x}
                  cy={y}
                  fill="none"
                  r="8"
                  stroke={b ? '#babce8' : '#4c5078'}
                  strokeWidth="2.5"
                />
              )}
              {to.includes(n) && <circle cx={x} cy={y} fill="#d59429" r="5.5" />}
            </g>
          );
        })}
      </svg>
      <span>
        {from.length ? '○ ' + from.map(keyName).join(' + ') + '  →  ' : ''}●{' '}
        {to.map(keyName).join(' + ')}
        {steps[focus]!.finger ? ' · ' + steps[focus]!.finger : ''}
      </span>
    </div>
  );
}

const options: Concern[] = [
  'pitch',
  'pulse',
  'chord',
  'release',
  'memory',
  'balance',
  'pedal',
];
export default function Repair({
  initial,
  preview,
  daily,
  close,
  recheck,
}: {
  initial: Spot;
  preview: boolean;
  daily?: boolean;
  close: () => void;
  recheck?: Check;
}) {
  const [spot, set] = useState(initial);
  const [now] = useState(Date.now);
  const [prefs] = useState(() => store.settings.teaching);
  const previous = latest(prefs, spot, now);
  const [round, adapt] = useState(
    () => (previous?.strategy ?? 0) + (previous?.outcome === 'retry' ? 1 : 0)
  );
  const [phase, go] = useState<Phase>(
    recheck?.outcome === 'rejoined' ? 'connect' : 'why'
  );
  const [requestBlind, request] = useState(true);
  const [screen, simulate] = useState(preview);
  const [simplified, passed] = useState(false);
  const [result, show] = useState<Result>();
  const [first, keep] = useState<Result>();
  const [message, say] = useState('');
  const [plays, play] = useState(0);
  const [retries, retry] = useState(0);
  const [listened, confirm] = useState(false);
  const [pending, wait] = useState(false);
  const [failed, fail] = useState(false);
  const [cold, cool] = useState(
    !!recheck && recheck.outcome === 'rejoined' && !!recheck.due && recheck.due <= now
  );
  const [saved, status] = useState<Outcome>();
  const [channel, lock] = useState<string>();
  const port = useMidiState().connectedInput;
  const { prepare, stop, busy, issue } = useAudition();
  const [playing, hear] = useState<number>();
  const title = useRef<HTMLHeadingElement>(null);
  const lesson = exercise(spot, round);
  const playingNow = phase === 'drill' || phase === 'check';

  const sound = spot.kind === 'pedal' || spot.kind === 'balance';
  const exact =
    spot.kind === 'pulse' ||
    spot.kind === 'setup' ||
    spot.kind === 'release' ||
    spot.kind === 'overlap' ||
    spot.kind === 'length';
  const evidence = previous?.heard;
  const failedTry = !!result?.miss;
  const stage =
    phase === 'why'
      ? 0
      : phase === 'drill' || (phase === 'input' && !requestBlind)
        ? 1
        : 2;
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
  }, [phase, round, spot.kind]);
  useEffect(() => {
    if (!playingNow) return;
    function pause() {
      go('why');
      say('That try was interrupted. Start again when you’re ready.');
      cool(false);
    }
    const off = screen
      ? () => {}
      : midi.subscribeState(() => {
          if (midi.connectedInput?.id !== channel) pause();
        });
    const hide = () => {
      if (document.hidden) pause();
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      off();
      document.removeEventListener('visibilitychange', hide);
    };
  }, [playingNow, screen, channel]);
  useEffect(() => {
    if (playing === undefined) return;
    const end = () => hear(undefined);
    const id = window.setTimeout(end, Math.max(0, playing - performance.now() + 50));
    document.addEventListener('visibilitychange', end);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener('visibilitychange', end);
    };
  }, [playing]);
  function quiet() {
    stop();
    hear(undefined);
  }
  async function listen(notes: ClipNote[]) {
    quiet();
    cool(false);
    if (!(await prepare(true))) return;
    const clip = session.playClip(notes);
    if (!clip) return;
    hear(clip.endsAtMs);
  }
  async function persist(outcome: Outcome, heard?: Observations) {
    if (screen) return;
    wait(true);
    fail(false);
    try {
      const teaching = remember(
        store.settings.teaching,
        spot,
        round,
        outcome,
        Date.now(),
        heard
      );
      await store.writeSettings({ teaching });
      status(teaching.checks![0]!.outcome);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  function begin(blind: boolean, asScreen = screen) {
    quiet();
    say('');
    simulate(asScreen);
    lock(port?.id);
    play((n) => n + 1);
    request(blind);
    confirm(false);
    go(!asScreen && !port ? 'input' : blind ? 'check' : 'drill');
  }
  function change(kind: Concern) {
    quiet();
    cool(false);
    passed(false);
    show(undefined);
    keep(undefined);
    say('');
    retry(0);
    status(undefined);
    const next = { ...spot, kind };
    const old = latest(prefs, next, now);
    set(next);
    adapt((old?.strategy ?? 0) + (old?.outcome === 'retry' ? 1 : 0));
    go('why');
  }
  function complete(turn: Result) {
    const blind = phase === 'check';
    let miss = turn.miss;
    const heard = turn.heard;
    if (!miss && spot.kind === 'pulse' && (heard.rhythm ?? 0) > 48)
      miss =
        'The spacing varied near change ' + heard.slowAt + '. Count through that change.';
    if (!miss && spot.kind === 'release' && spot.joined && (heard.gap ?? 0) > 90)
      miss = 'There was still a gap between notes. Prepare the next key before lifting.';
    if (!miss && spot.kind === 'chord' && (heard.spread ?? 0) > 150)
      miss =
        'The chord arrived in stages. Try touching the keys silently before you play.';
    const outcome: Outcome = miss
      ? 'retry'
      : !blind
        ? 'simplified'
        : sound
          ? 'listen'
          : cold
            ? 'retained'
            : 'rejoined';
    if (blind) {
      show({ ...turn, miss });
      keep((old) => old ?? turn);
    } else show(undefined);
    if (miss) {
      retry((i) => i + 1);
      say(miss);
      go('review');
    } else if (!blind) {
      passed(true);
      go('connect');
      say(bridge(spot, round, heard));
    } else {
      retry(0);
      go('review');
    }
    void persist(outcome, blind && Object.keys(heard).length ? heard : undefined);
    cool(false);
  }
  function another() {
    quiet();
    cool(false);
    if (result?.missedAt !== undefined && result.missedAt !== spot.focus) {
      const next = refocus(spot, result.missedAt);
      set(next);
      adapt(0);
      keep(undefined);
      retry(0);
    } else adapt((i) => i + 1);
    go('why');
    show(undefined);
    passed(false);
    status(undefined);
  }
  function prompt() {
    switch (phase) {
      case 'rest':
        return [
          'Take your hands off the keys',
          'Leave this exercise here. If the movement keeps feeling difficult, show it to a teacher.',
        ];
      case 'input':
        return [
          'Choose how to play',
          'Connect your keyboard to save the check, or try it on screen.',
        ];
      case 'why':
        return [lesson.title, message || spot.observation];
      case 'drill':
        return ['Just this move', lesson.cue];
      case 'check':
        return [
          'Play without the lights',
          'Play the group in order. Release the last keys to finish.',
        ];
      case 'connect':
        return [
          cold ? 'Try it before warming up' : 'Back to the phrase',
          message || 'Play this short group once without key lights.',
        ];
      case 'review':
        if (message) return ['Try another way', message];
        if (sound && !listened)
          return [
            'What did you hear?',
            spot.kind === 'balance'
              ? 'Could you follow the top line above the other notes?'
              : 'Did the harmony clear where you wanted it to?',
          ];
        return [
          listened
            ? 'Keep that sound in mind'
            : saved === 'retained'
              ? 'You remembered it'
              : 'The notes held together',
          exact
            ? 'The notes were in order. Try the original check for the written timing and releases.'
            : 'You played this group without corrections or lights. Try the original phrase in your lesson.',
        ];
    }
  }
  const [main, label] = prompt();
  return (
    <section className="teach repair" aria-label="Personal coaching">
      <div className="teach-top">
        <span>{daily ? 'Timer paused · ' : ''}Piano teacher</span>
        <button className="quiet" onClick={close}>
          {recheck ? 'Finish' : 'Back to lesson'} →
        </button>
      </div>
      {phase !== 'rest' && (
        <ol className="teach-rail">
          {['Find the snag', 'Isolate', 'Reconnect'].map((s, i) => (
            <li key={s} aria-current={i === stage ? 'step' : undefined}>
              {i + 1} · {s}
            </li>
          ))}
        </ol>
      )}
      <div className="repair-card">
        <div className="date-line">
          {spot.title} · {spot.label}
        </div>
        <h1 tabIndex={-1} ref={title}>
          {main}
        </h1>
        <p role="status">{label}</p>
        {phase === 'why' && (
          <>
            {previous && (
              <small>
                Last time ·{' '}
                {previous.outcome === 'retry'
                  ? 'This change needed another try. Let’s switch approaches.'
                  : previous.outcome === 'rejoined' || previous.outcome === 'retained'
                    ? 'You played this group after “' +
                      exercise(spot, previous.strategy).title +
                      '”.'
                    : 'You’ve practised this spot before.'}
              </small>
            )}
            <div className="repair-reason">
              <b>What we’ll test</b>
              <p>{lesson.why}</p>
            </div>
            {spot.kind === 'setup' && (
              <a href="#/check" className="text-link">
                Check keyboard timing →
              </a>
            )}
            {spot.kind !== 'pulse' && spot.kind !== 'setup' && <Landing spot={spot} />}
            <p>{lesson.cue}</p>
          </>
        )}
        {phase === 'connect' && !cold && (
          <div className="repair-line">
            {spot.steps.map((s, i) => (
              <span key={i} aria-current={i === spot.focus ? 'step' : undefined}>
                <small>{i + 1}</small>
                {s.keys.map(keyName).join(' + ')}
              </span>
            ))}
          </div>
        )}
        {phase === 'review' && (
          <>
            {message && simplified && failedTry && (
              <p>
                {result?.missedAt !== undefined && result.missedAt !== spot.focus
                  ? 'This time the snag moved. Let’s isolate that change next.'
                  : spot.kind === 'pulse' && !screen && result?.heard.rhythm !== undefined
                    ? 'The spacing changed as the pitches came back. Let’s reduce the number of notes.'
                    : 'The small move worked by itself. Let’s try a different way to remember it.'}
              </p>
            )}
            {sound && result && !message && (
              <small>
                Listen on your piano. The replay shows notes and timing. It leaves out
                pedal and touch.
              </small>
            )}
            {!screen && result && !message && (
              <Evidence
                current={result.heard}
                prior={first && first.notes !== result.notes ? first.heard : evidence}
                kind={spot.kind}
              />
            )}
            {!screen && saved && !pending && !failed && (
              <small>
                {saved === 'retained'
                  ? 'Later recall saved.'
                  : saved === 'listen'
                    ? 'Listening example saved. You judge the sound.'
                    : 'Saved for a fresh try in Practise from tomorrow.'}{' '}
                Lesson grades stay separate.
              </small>
            )}
            {retries >= 2 && (
              <p>
                It’s fine to stop. Show a teacher {spot.label.toLowerCase()} and ask them
                to watch the movement into{' '}
                {spot.steps[spot.focus]!.keys.map(keyName).join(' + ')}.
              </p>
            )}
          </>
        )}
      </div>
      {playingNow && (
        <Player
          key={plays}
          steps={phase === 'check' ? spot.steps : lesson.steps}
          screen={screen}
          blind={phase === 'check'}
          done={complete}
          stop={() => {
            go('why');
            cool(false);
          }}
        />
      )}
      {!playingNow && phase !== 'rest' && (
        <div className="teach-controls">
          {playing || busy ? (
            <button onClick={quiet}>Stop</button>
          ) : (
            <>
              {phase === 'why' && (
                <button
                  className="primary"
                  disabled={pending}
                  onClick={() => begin(false)}
                >
                  Try this move
                </button>
              )}
              {(phase === 'connect' || phase === 'input') &&
                (!port && !screen ? (
                  <>
                    <button className="primary" onClick={() => void prepare(false)}>
                      Connect MIDI
                    </button>
                    <button
                      onClick={() => begin(phase === 'connect' || requestBlind, true)}
                    >
                      Try on screen
                    </button>
                  </>
                ) : (
                  <button
                    className="primary"
                    disabled={pending}
                    onClick={() => begin(phase === 'connect' || requestBlind)}
                  >
                    {phase === 'connect' || requestBlind
                      ? 'Play without lights'
                      : 'Try this move'}
                  </button>
                ))}
              {phase === 'review' &&
                (message ? (
                  <button disabled={pending} className="primary" onClick={another}>
                    Try a different exercise
                  </button>
                ) : sound && !listened ? (
                  <>
                    <button
                      className="primary"
                      disabled={pending}
                      onClick={() => confirm(true)}
                    >
                      Yes, I heard it
                    </button>
                    <button
                      disabled={pending}
                      onClick={() => {
                        void persist('retry');
                        another();
                      }}
                    >
                      Not yet · Try a different exercise
                    </button>
                  </>
                ) : (
                  <button className="primary" disabled={pending} onClick={close}>
                    {recheck ? 'Finish' : 'Continue lesson'} →
                  </button>
                ))}
              {phase !== 'review' && phase !== 'input' && (
                <button
                  onClick={() =>
                    void listen(model(phase === 'why' ? lesson.steps : spot.steps))
                  }
                >
                  {cold
                    ? 'Hear a reminder'
                    : phase === 'why'
                      ? 'Hear it slowly'
                      : 'Hear the phrase'}
                </button>
              )}
              {phase === 'review' && result && (
                <button onClick={() => void listen(result.notes)}>Hear my try</button>
              )}
              {phase === 'review' && result && first && first.notes !== result.notes && (
                <button onClick={() => void listen(first.notes)}>Hear first try</button>
              )}
              {phase === 'review' && (
                <button disabled={pending} onClick={() => begin(!message || simplified)}>
                  Play again
                </button>
              )}
            </>
          )}
        </div>
      )}
      {screen && <small>Screen practice · Unsaved. Use MIDI for a later check.</small>}
      {phase === 'rest' ? (
        <div className="teach-controls">
          <button className="primary" onClick={close}>
            Leave this exercise
          </button>
          <a className="text-link" href="#/technique?movement=pause">
            Movement coach →
          </a>
        </div>
      ) : (
        <>
          {!playingNow && (
            <details className="repair-more" key={spot.kind + phase}>
              <summary>Something else feels hard?</summary>
              <div className="teach-choices">
                {options
                  .filter((k) =>
                    k === 'chord'
                      ? spot.steps[spot.focus]!.keys.length > 1
                      : k === 'balance'
                        ? spot.steps.some((s) => s.keys.length > 1)
                        : k === 'release' || k === 'pulse'
                          ? spot.steps.length > 1
                          : true
                  )
                  .map((k) => (
                    <button
                      disabled={pending}
                      key={k}
                      aria-pressed={k === spot.kind}
                      onClick={() => change(k)}
                    >
                      {concerns[k]}
                    </button>
                  ))}
              </div>
              <p>{spot.hint}</p>
            </details>
          )}
          <button
            className="quiet"
            onClick={() => {
              quiet();
              cool(false);
              go('rest');
            }}
          >
            My hands feel tense · Pause
          </button>
        </>
      )}
      {issue && <p role="alert">{issue}</p>}
      {failed && (
        <p role="alert">Couldn’t save the check. Keep practising here or try again.</p>
      )}
    </section>
  );
}
