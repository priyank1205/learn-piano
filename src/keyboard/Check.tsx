import { checkedPiano, sizeOf } from './range.ts';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { audio, session } from '../audio/index.ts';
import Instrument from '../first/Instrument.tsx';
import Icon from '../Icon.tsx';
import { midi, useMidiState } from '../midi.ts';
import { useAudition } from '../song/useAudition.ts';
import { store, useProgressStore } from '../store/index.ts';
import { keyName } from '../theory.ts';
import { Line, Spread } from './Charts.tsx';
import {
  allowed,
  check,
  inOrder,
  keysOf,
  lateOne,
  place,
  read,
  shiftFor,
  SLOW_SOUND_MS,
  soundDelay,
  windowMs,
  type KeyboardCheck,
  type Reading,
  type Tap,
} from './measure.ts';
import { useTaps } from './useTaps.ts';
import '../first/first.css';
import './check.css';

type Step = 'keys' | 'beat' | 'late' | 'done';
const steps: { id: Step; label: string }[] = [
  { id: 'keys', label: 'Your keys' },
  { id: 'beat', label: 'Your beat' },
  { id: 'late', label: 'One late note' },
];
const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' });
function Card({
  title,
  detail,
  alert,
  children,
  actions,
}: {
  title: string;
  detail: ReactNode;
  alert?: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="check-card">
      <div role="status">
        <h2>{title}</h2>
        <p>{detail}</p>
      </div>
      {children}
      {alert && <p role="alert">{alert}</p>}
      {actions && <div className="check-actions">{actions}</div>}
    </section>
  );
}

function Keys({ done }: { done: (low?: number, high?: number) => void }) {
  const port = useMidiState().connectedInput?.id;
  const size = sizeOf(useProgressStore().settings);
  const [[low, high], press] = useState<number[]>([]);
  useEffect(
    () =>
      midi.subscribe((e) => {
        if (e.type !== 'on' || e.portId !== port) return;
        press((k) => (k.length < 2 && !k.includes(e.pitch) ? [...k, e.pitch] : k));
      }),
    [port]
  );
  const range = low !== undefined && high !== undefined ? keysOf(low, high) : undefined;
  const steps = Math.abs(range?.moved ?? 0);
  const [title, detail] = !range
    ? low === undefined
      ? ['Press the lowest key', 'The very last one on the left.']
      : ['Now the highest key', 'The very last one on the right.']
    : range.moved
      ? [
          'Your keyboard is playing ' +
            (steps % 12
              ? steps + (steps === 1 ? ' key' : ' keys')
              : steps / 12 === 1
                ? 'an octave'
                : steps / 12 + ' octaves') +
            (range.moved > 0 ? ' too high' : ' too low'),
          'Set Transpose and Octave back to 0 on the keyboard, then try again. Until then, right notes would be marked wrong.',
        ]
      : range.whole
        ? [
            range.count + ' keys, all there',
            keyName(low!) + ' to ' + keyName(high!) + '. Nothing is transposed.',
          ]
        : [
            'Those keys are ' + Math.abs(range.count) + ' apart',
            'Press the very last key at each end, left one first.',
          ];
  const good = range?.whole && !range.moved;
  return (
    <Card
      title={title}
      detail={detail}
      actions={
        range ? (
          <>
            {good ? (
              <button className="primary" autoFocus onClick={() => done(low, high)}>
                Next
              </button>
            ) : (
              <>
                <button className="primary" autoFocus onClick={() => press([])}>
                  Try again
                </button>
                <button onClick={() => done()}>Skip this step</button>
              </>
            )}
          </>
        ) : (
          <button onClick={() => done()}>Skip this step</button>
        )
      }
    >
      <Instrument
        preview={false}
        onKey={() => {}}
        range={[21, 108]}
        guide={
          range
            ? []
            : [low === undefined ? (size === 88 ? 21 : 36) : low === 21 ? 108 : 96]
        }
        caption="MIDI · Listening"
      >
        {[low, high]
          .filter((k) => k !== undefined)
          .map(keyName)
          .join('  ·  ') || 'Waiting for a key'}
      </Instrument>
    </Card>
  );
}

/** The big pulse. On screen it is also the thing to tap. */
function Pad({
  taps,
  beats,
  preview,
}: {
  taps: ReturnType<typeof useTaps>;
  beats: number;
  preview: boolean;
}) {
  const { running, count, beat, heard } = taps;
  const label = count ? String(count) : running ? 'Tap' : '';
  const face = (
    <>
      {running && <i key={beat} />}
      <strong>{label}</strong>
    </>
  );
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.code !== 'Space' || e.repeat || !running) return;
    e.preventDefault();
    session.tapPreview(60);
    taps.tap(e.timeStamp);
  });
  useEffect(() => {
    if (!preview) return;
    const press = (e: KeyboardEvent) => onKey(e);
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [preview]);
  return (
    <div className="check-play">
      {preview ? (
        <button
          className="check-pad"
          aria-label="Tap here"
          disabled={!running}
          onPointerDown={(e) => {
            session.tapPreview(60);
            taps.tap(e.timeStamp);
          }}
        >
          {face}
        </button>
      ) : (
        <div className="check-pad">{face}</div>
      )}
      <div className="check-count" aria-label={heard + ' of ' + beats + ' taps heard'}>
        {Array.from({ length: beats }, (_, i) => (
          <i key={i} data-on={i < heard} />
        ))}
      </div>
    </div>
  );
}

function advice(reading: Reading, delay: number | null, reported: number | null) {
  if (reading.outcome === 'allow' && reading.ms > 120 && (reported ?? 0) < 40)
    return 'That is a long delay. Wireless headphones can do it. If yours are wired, tap with the click rather than after it, and run this again.';
  if (delay !== null && delay >= SLOW_SOUND_MS)
    return (
      'You hear each key about ' +
      delay +
      ' ms after you press it, which makes playing harder. Wired headphones or your Mac’s own speakers will feel better.'
    );
}

function verdict(r: Reading, round: number, preview: boolean): [string, string] {
  const ms = Math.round(Math.abs(r.ms));
  switch (r.outcome) {
    case 'few':
      return [
        r.taps.length
          ? 'Only ' +
            r.taps.length +
            (r.taps.length === 1 ? ' tap' : ' taps') +
            ' came through'
          : 'No taps came through',
        'Play one key on every click, all ' + check.beats + ' of them. Any key will do.',
      ];
    case 'uneven':
      return [
        'Too uneven to tell',
        round > 1
          ? 'That’s fine this early on. Skip it for now and come back in a week or two.'
          : 'Tap your foot with the first four clicks, then let your finger join in.',
      ];
    case 'drift':
      return [
        'You drifted away from the click',
        'Let the click lead, even if it feels slow, and try once more.',
      ];
    case 'fair':
      return [
        'Right on the click',
        'There’s nothing to correct. Your notes are marked exactly as you play them.',
      ];
    case 'ahead':
      return [
        ms + ' ms ahead of the click',
        'Sound can’t arrive before it’s made, so this is usually hurrying. Wait for each click and try again.',
      ];
    case 'allow':
      return r.ms > 0
        ? [
            'Late by the same ' + ms + ' ms',
            'Steady like that, it’s most likely the sound reaching you late, not your hands. ' +
              (preview
                ? 'With your keyboard, the app would take it off every note.'
                : 'The app now takes it off every note.'),
          ]
        : [
            'Just ahead of the click',
            'You land about ' +
              ms +
              ' ms early, as most people do. ' +
              (preview
                ? 'With your keyboard, the app would allow for it.'
                : 'The app now allows for it.'),
          ];
  }
}

export default function Check() {
  const { settings } = useProgressStore();
  const saved = settings.keyboard;
  const { connectedInput } = useMidiState();
  const { prepare, busy, issue } = useAudition();
  const [preview, setPreview] = useState(false);
  const [step, go] = useState<Step>();
  const [inputId, identify] = useState<string>();
  const [ends, setEnds] = useState<[number, number]>();
  const [reading, setReading] = useState<Reading>();
  const [shift, setShift] = useState(0);
  const [reported, setReported] = useState<number | null>(null);
  const [round, setRound] = useState(0);
  const [taps, setTaps] = useState<Tap[]>();
  const [agreed, agree] = useState<boolean>();
  const [failed, fail] = useState(false);
  const [copied, copy] = useState(false);
  const top = useRef<HTMLDivElement>(null);

  async function save(next: Partial<KeyboardCheck>) {
    if (preview) return;
    if (step && inputId !== connectedInput?.id) {
      fail(true);
      return;
    }
    fail(false);
    try {
      const base = { at: Date.now(), shiftMs: 0, spreadMs: 0, delayMs: null };
      await store.writeSettings(
        checkedPiano(
          store.settings,
          { ...base, ...store.settings.keyboard, ...next, at: Date.now() },
          next.spreadMs !== undefined ? connectedInput : undefined
        )
      );
    } catch {
      fail(true);
    }
  }
  function keep(r: Reading, by: number) {
    setShift(by);
    const heard = audio.medianToSpeakerMs();
    void save({
      shiftMs: by,
      spreadMs: Math.round(r.spread),
      delayMs: heard === null ? null : Math.round(heard),
      low: ends?.[0],
      high: ends?.[1],
      agreed: undefined,
    });
  }
  const beat = useTaps(preview, (times, run) => {
    const r = read(place(times, run.start, run.beats), run.beats);
    setReported(preview ? null : audio.medianToSpeakerMs());
    setReading(r);
    setRound(round + 1);
    if (r.outcome === 'fair' || r.outcome === 'allow') keep(r, shiftFor(r));
  });
  const late = useTaps(preview, (times, run) =>
    setTaps(inOrder(times, run.start + shift, run.beats))
  );
  async function start(screen: boolean) {
    setEnds(undefined);
    identify(undefined);
    setPreview(screen);
    if (!(await prepare(screen))) return;
    audio.resetCounters();
    setReading(undefined);
    setTaps(undefined);
    agree(undefined);
    setShift(0);
    setRound(0);
    go(screen ? 'beat' : 'keys');
  }
  function move(next: Step) {
    go(next);
    top.current?.scrollIntoView({ block: 'nearest' });
  }

  const odd = taps && lateOne(taps);
  const counted = odd && odd.ms > windowMs;
  const settled = reading && (reading.outcome === 'fair' || shift !== 0);
  const delay = soundDelay(reported, shift);
  const note = reading && settled ? advice(reading, delay, reported) : undefined;
  const details = () =>
    [
      'Keyboard check · ' + new Date().toISOString(),
      'Keyboard: ' + (preview ? 'on screen' : (connectedInput?.name ?? 'unknown')),
      'Keys: ' + (ends?.join(' to ') ?? 'skipped'),
      'Key to sound: ' + (reported === null ? 'unknown' : Math.round(reported) + ' ms'),
      'Output latency: ' + Math.round(session.calibration?.outputLatencyMs ?? 0) + ' ms',
      'Allowed for: ' + shift + ' ms',
      'First round (ms): ' + reading?.taps.map((t) => Math.round(t.ms)).join(' '),
      'Late note round (ms): ' +
        taps?.map((t) => t.beat + 1 + ':' + Math.round(t.ms)).join(' '),
      'Picked as late: ' + (odd ? 'tap ' + (odd.beat + 1) : 'none'),
    ].join('\n');

  return (
    <div className="check" ref={top}>
      <div className="check-head">
        <div>
          <h1>Keyboard check</h1>
          <p>
            {step
              ? preview
                ? 'On screen, so nothing is saved.'
                : connectedInput?.name
              : 'About a minute. The app learns how late your sound arrives, so it never blames you for it.'}
          </p>
        </div>
        {step && step !== 'done' && (
          <ol>
            {steps
              .filter((s) => !preview || s.id !== 'keys')
              .map((s, i, all) => {
                const at = all.findIndex((x) => x.id === step);
                return (
                  <li
                    key={s.id}
                    aria-current={i === at ? 'step' : undefined}
                    data-done={i < at}
                  >
                    <span>{i < at ? <Icon name="check" size={14} /> : i + 1}</span>
                    {s.label}
                  </li>
                );
              })}
          </ol>
        )}
      </div>

      {!step && (
        <a href="#/piano" className="text-link">
          {sizeOf(settings)} keys · Switch piano or check changed bars{' '}
          <Icon name="arrow" size={16} />
        </a>
      )}
      {!step && (
        <Card
          title={saved ? allowed(saved.shiftMs) : 'Three quick steps'}
          detail={
            saved
              ? 'Checked on ' +
                date.format(saved.at) +
                '. Run it again if you change headphones or speakers.'
              : 'Press your lowest and highest keys, tap along with a click, then play one note late on purpose and see if the app spots it.'
          }
          alert={issue}
          actions={
            <>
              <button
                className="primary"
                disabled={busy}
                onClick={() => void start(false)}
              >
                {busy ? 'Getting ready…' : saved ? 'Check again' : 'Start the check'}
              </button>
              <button disabled={busy} onClick={() => void start(true)}>
                Try it on screen
              </button>
              {!!saved?.shiftMs && (
                <button className="text-link" onClick={() => void save({ shiftMs: 0 })}>
                  Stop correcting
                </button>
              )}
            </>
          }
        />
      )}

      {step === 'keys' && (
        <Keys
          key={connectedInput?.id}
          done={(low, high) => {
            identify(connectedInput?.id);
            setEnds(low === undefined || high === undefined ? undefined : [low, high]);
            move('beat');
          }}
        />
      )}

      {step === 'beat' &&
        (reading && !beat.running ? (
          <Card
            title={verdict(reading, round, preview)[0]}
            detail={verdict(reading, round, preview)[1]}
            alert={failed ? 'Couldn’t save that. Please try again.' : undefined}
            actions={
              settled ? (
                <>
                  <button className="primary" autoFocus onClick={() => move('late')}>
                    Next
                  </button>
                  <button onClick={() => void beat.begin(check.beats)}>Tap again</button>
                </>
              ) : (
                <>
                  <button
                    className="primary"
                    autoFocus
                    onClick={() => void beat.begin(check.beats)}
                  >
                    Try again
                  </button>
                  {reading.outcome === 'ahead' ? (
                    <button onClick={() => keep(reading, shiftFor(reading))}>
                      Allow for it anyway
                    </button>
                  ) : (
                    round > 1 && (
                      <button onClick={() => move('done')}>Skip for now</button>
                    )
                  )}
                </>
              )
            }
          >
            {reading.taps.length > 3 && (
              <Spread key={round} taps={reading.taps} shift={settled ? shift : 0} />
            )}
            {note && <p className="check-note">{note}</p>}
          </Card>
        ) : (
          <Card
            title={
              beat.count
                ? 'Listen'
                : beat.running
                  ? 'Tap with the click'
                  : 'Tap along with the click'
            }
            detail={
              beat.running
                ? beat.count
                  ? 'Start on the next one.'
                  : 'Keep going, even if you miss one.'
                : check.countIn +
                  ' clicks to get ready, then ' +
                  check.beats +
                  ' taps. ' +
                  (preview ? 'Tap the circle or press Space.' : 'Use any one key.')
            }
            alert={beat.error}
            actions={
              beat.running ? (
                <button onClick={beat.stop}>Stop</button>
              ) : (
                <button
                  className="primary"
                  disabled={beat.busy}
                  onClick={() => void beat.begin(check.beats)}
                >
                  <Icon name="play" size={16} /> Start the click
                </button>
              )
            }
          >
            <Pad taps={beat} beats={check.beats} preview={preview} />
          </Card>
        ))}

      {step === 'late' &&
        (taps && !late.running ? (
          <Card
            title={
              agreed === false
                ? 'Then the app has it wrong'
                : odd
                  ? 'Tap ' + (odd.beat + 1) + ' was late'
                  : taps.length < 5
                    ? 'Not enough taps to tell'
                    : 'Nothing stood out as late'
            }
            detail={
              agreed === false
                ? 'Copy what it heard and pass it on, so it can be fixed. The numbers show how far each tap was from its click.'
                : odd
                  ? 'It came ' +
                    Math.round(odd.ms) +
                    ' ms after its click. ' +
                    (counted
                      ? ''
                      : 'At this speed anything within ' +
                        windowMs +
                        ' ms still counts as on time. ') +
                    'Was that the one?'
                  : 'Make it obvious. Hold one tap back until you’re about halfway to the next click.'
            }
            actions={
              agreed === false ? (
                <>
                  <button
                    className="primary"
                    onClick={() =>
                      void navigator.clipboard.writeText(details()).then(() => copy(true))
                    }
                  >
                    {copied ? 'Copied' : 'Copy what it heard'}
                  </button>
                  <button
                    onClick={() => {
                      agree(undefined);
                      copy(false);
                      setTaps(undefined);
                    }}
                  >
                    Try again
                  </button>
                  <button onClick={() => move('done')}>Finish</button>
                </>
              ) : odd ? (
                <>
                  <button
                    className="primary"
                    autoFocus
                    onClick={() => {
                      agree(true);
                      void save({ agreed: true });
                      move('done');
                    }}
                  >
                    Yes, that’s it
                  </button>
                  <button
                    onClick={() => {
                      agree(false);
                      void save({ agreed: false });
                    }}
                  >
                    No, it wasn’t
                  </button>
                </>
              ) : (
                <>
                  <button
                    className="primary"
                    autoFocus
                    onClick={() => void late.begin(check.trick)}
                  >
                    Try again
                  </button>
                  <button onClick={() => move('done')}>Finish</button>
                </>
              )
            }
          >
            {taps.length > 0 && <Line taps={taps} late={odd} beats={check.trick} />}
          </Card>
        ) : (
          <Card
            title={
              late.count
                ? 'Listen'
                : late.running
                  ? 'Make one late'
                  : 'Now try to catch it out'
            }
            detail={
              late.running
                ? late.count
                  ? 'Start on the next one.'
                  : 'Any one you like. Remember which.'
                : 'Tap ' +
                  check.trick +
                  ' more, and play one of them late on purpose. The app has to say which.'
            }
            alert={late.error}
            actions={
              late.running ? (
                <button onClick={late.stop}>Stop</button>
              ) : (
                <>
                  <button
                    className="primary"
                    disabled={late.busy}
                    onClick={() => void late.begin(check.trick)}
                  >
                    <Icon name="play" size={16} /> Start the click
                  </button>
                  <button onClick={() => move('done')}>Skip this step</button>
                </>
              )
            }
          >
            <Pad taps={late} beats={check.trick} preview={preview} />
          </Card>
        ))}

      {step === 'done' && (
        <Card
          title={
            !settled ? 'Leave it for now' : agreed ? 'You and the app agree' : 'All set'
          }
          detail={
            preview
              ? 'That’s how it works. Run it once on your keyboard to make it count.'
              : settled
                ? 'From here on, a note marked late really was late.'
                : 'Your timing is marked as the app hears it. Come back when the beat feels steadier.'
          }
          actions={
            <>
              <a className="action primary" href={preview ? '#/' : '#/tunes'}>
                {preview ? 'Back to Tonight' : 'Play a tune'}
              </a>
              <button onClick={() => go(undefined)}>Check again</button>
            </>
          }
        >
          <dl className="check-facts">
            {ends && (
              <div>
                <dt>Keys</dt>
                <dd>
                  {keysOf(...ends).count}, {keyName(ends[0])} to {keyName(ends[1])}
                </dd>
              </div>
            )}
            {settled && (
              <div>
                <dt>Timing</dt>
                <dd>{allowed(shift)}</dd>
              </div>
            )}
            {delay !== null && (
              <div>
                <dt>Key to sound</dt>
                <dd>
                  {delay} ms,{' '}
                  {delay < SLOW_SOUND_MS ? 'feels instant' : 'slow enough to feel'}
                </dd>
              </div>
            )}
          </dl>
          {note && <p className="check-note">{note}</p>}
        </Card>
      )}
      {step && step !== 'done' && !connectedInput && !preview && (
        <p role="alert">Your keyboard has disconnected. Plug it back in to carry on.</p>
      )}
    </div>
  );
}
