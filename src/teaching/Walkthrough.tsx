import { slips, type Signal } from './diagnosis.ts';
import { useEffect, useReducer, useRef, useState, type CSSProperties } from 'react';
import Icon from '../Icon.tsx';
import { session, audio, useAudioTick, type ClipNote } from '../audio/index.ts';
import { useAudition } from '../song/useAudition.ts';
import { midi, useMidiState } from '../midi.ts';
import { store, useProgressStore } from '../store/store.ts';
import { Rehearsal } from '../daily/music.ts';
import { names } from '../curriculum/patterns.ts';
import { keyboardRange } from '../curriculum/check.ts';
import Instrument, { type KeyInput } from '../first/Instrument.tsx';
import Staff from '../curriculum/Staff.tsx';
import Sheet from '../reading/Sheet.tsx';
import '../reading/reading.css';
import '../first/first.css';
import {
  source,
  excerpt,
  correction,
  listenBack,
  unpack,
  rhythmOnly,
  handoff,
  describe,
  type Lesson,
  type Preferences,
} from './lesson.ts';

type Playback = {
  startsAtMs: number;
  endsAtMs: number;
  notes: ClipNote[];
  label: string;
  offset?: number;
};
type Props = {
  coach: (signal: Signal, screen: boolean) => void;
  lesson: Lesson;
  id: string;
  preview: boolean;
  daily: boolean;
  close: () => void;
};

export default function Walkthrough({
  lesson: l,
  id,
  preview,
  daily,
  close,
  coach,
}: Props) {
  const prefs = useProgressStore().settings.teaching;
  const [plan] = useState(() => source(l, prefs?.places?.[id]));
  const { steps, focus } = plan;
  const [start, setStart] = useState(Math.max(0, focus - 1));
  const [size, resize] = useState(5);
  const end = Math.min(start + size, steps.length);
  const slice = steps.slice(start, end);
  const group = l.forGroup?.(start, end) ?? l;
  const [phase, setPhase] = useState<'watch' | 'try' | 'apply'>('watch');
  const [screen, setScreen] = useState(preview);
  const [blind, hide] = useState(false);
  const [speed, pace] = useState(0.7);
  const [chosen, choose] = useState(focus);
  const [hand, reset] = useState(() => new Rehearsal());
  const [, draw] = useReducer((n) => n + 1, 0);
  const [observation, observe] = useState<ReturnType<typeof listenBack>>();
  const [heard, notice] = useState(false);
  const [wrong, miss] = useState<number>();
  const [stuck, expand] = useState(false);
  const [difficulty, focusOn] = useState<'Notes' | 'Rhythm' | 'Sound'>('Notes');
  const [saving, save] = useState(false);
  const [error, problem] = useState('');
  const [playing, play] = useState<Playback>();
  const audioPlayer = useAudition();
  const { connectedInput } = useMidiState();
  const tick = useAudioTick(!!playing, 30);
  const heading = useRef<HTMLHeadingElement>(null);
  const watching = phase === 'watch',
    trying = phase === 'try';
  const pos = trying ? Math.min(hand.cursor + start, end - 1) : chosen;
  const seconds = playing ? (tick - playing.startsAtMs) / 1000 : 0;
  const index =
    playing?.offset !== undefined
      ? Math.min(
          end - 1,
          Math.max(
            playing.offset,
            steps.findLastIndex(
              (s) => s.at <= steps[playing.offset!]!.at + seconds * speed
            )
          )
        )
      : pos;
  const current = steps[index]!;
  const pitches = slice.flatMap((s) => s.keys);
  if (playing && playing.offset === undefined)
    pitches.push(...playing.notes.map((n) => n.pitch));
  const board = keyboardRange(Math.min(...pitches), Math.max(...pitches));
  const waiting = hand.cursor === slice.length;
  const hidden = trying && blind && wrong === undefined && !playing;
  const pending = current.keys.filter((k) => !hand.selected.includes(k));
  const lit = playing
    ? playing.notes
        .filter((n) => n.at <= seconds && seconds < n.at + n.duration)
        .map((n) => n.pitch)
    : hidden || (!watching && (!trying || waiting))
      ? []
      : pending;
  const label = (p: number[]) => names(p, l.study);
  const help = describe(current, index > start ? steps[index - 1] : undefined, l.study);
  const fix =
    wrong !== undefined
      ? correction(wrong, pending.length ? pending : current.keys, l.study)
      : undefined;
  const busy = audioPlayer.busy || !!playing;
  const saved = prefs?.places?.[id];
  const bookmarked = saved?.phrase === plan.phrase && saved?.index === pos;
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [phase, start, size]);
  useEffect(() => {
    const mode = audio.mode;
    session.setMode('dry');
    return () => {
      session.panic();
      session.setMode(mode);
    };
  }, []);
  useEffect(() => {
    function suspend() {
      hand.releaseAll(performance.now());
      play(undefined);
      session.panic();
      draw();
    }
    const hide = () => {
      if (document.hidden) suspend();
    };
    const off = midi.onDisconnect(suspend);
    document.addEventListener('visibilitychange', hide);
    return () => {
      off();
      document.removeEventListener('visibilitychange', hide);
    };
  }, [hand]);
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(
      () => play(undefined),
      Math.max(0, playing.endsAtMs - performance.now() + 90)
    );
    return () => clearTimeout(timer);
  }, [playing]);
  useEffect(() => {
    if (!busy && trying) hand.resume(performance.now());
  }, [busy, trying, hand]);
  function stop() {
    audioPlayer.stop();
    play(undefined);
  }
  async function hear(notes: ClipNote[], label: string, offset?: number) {
    stop();
    if (trying) hand.suspend(performance.now());
    if (!(await audioPlayer.prepare(true))) return;
    const time = session.playClip(notes);
    if (time) {
      play({ ...time, label, notes, offset });
      if (watching && offset === start && notes.length >= slice.length) notice(true);
    } else problem('Couldn’t play this example. You can still follow the keys.');
  }
  function model(from = start, to = end) {
    void hear(excerpt(l.notes, steps, from, to, speed), 'Example', from);
  }
  function begin(memory = false) {
    stop();
    hide(memory);
    observe(undefined);
    reset(new Rehearsal());
    miss(undefined);
    expand(false);
    setPhase('try');
  }
  function watch(from: number, count = 5, point = from) {
    stop();
    hide(false);
    observe(undefined);
    notice(false);
    setStart(from);
    resize(count);
    choose(point);
    miss(undefined);
    reset(new Rehearsal());
    expand(false);
    setPhase('watch');
  }
  function key(input: KeyInput) {
    if (!trying || busy) return;
    if (hand.cursor === slice.length) {
      if (!input.down) hand.release(input.pitch, input.ts);
    } else {
      const next = slice[hand.cursor]!;
      const moved = hand.play(input, next, screen, true, true, next.held);
      if (moved) {
        miss(undefined);
        expand(false);
      } else if (input.down) {
        if (!next.keys.includes(input.pitch)) {
          miss(input.pitch);
          hide(false);
        } else miss(undefined);
      }
    }
    if (hand.cursor === slice.length && !hand.held.size) {
      const tip = hand.corrections
        ? undefined
        : listenBack(slice, hand.take().notes, l, !screen);
      observe(tip);
      choose(hand.corrections ? start + hand.lastMiss : tip ? start + tip.at : end - 1);
      focusOn(tip ? 'Rhythm' : 'Notes');
      setPhase('apply');
      expand(false);
    }
    draw();
  }
  async function change(patch: Preferences) {
    save(true);
    problem('');
    try {
      await store.writeSettings({ teaching: { ...prefs, ...patch } });
    } catch {
      problem('Couldn’t save this preference. Your lesson is still here.');
    } finally {
      save(false);
    }
  }
  function mark() {
    const places = { ...prefs?.places };
    if (bookmarked) delete places[id];
    else places[id] = { index: pos, phrase: plan.phrase };
    void change({ places });
  }
  const handleRepair = () => {
    const point = pos;
    pace(0.5);
    watch(Math.max(0, point - 1), 2, point);
  };
  function investigate() {
    stop();
    const slip = slips(slice, hand.take().notes, hand.targets);
    const where = slip ? start + slip.at : observation ? start + observation.at : pos;
    // The demonstration may include grace notes before printed attacks.
    const time = (steps[where]!.at * (l.bpm ?? 60)) / 60;
    const printed = l.staff?.steps.findIndex((s) => s.at + 0.0002 >= time) ?? where;
    const at = printed < 0 ? where : printed;
    coach(
      observation
        ? { at, kind: observation.kind, evidence: observation.tip }
        : { ...slip, at, kind: !slip && blind ? 'memory' : undefined },
      screen
    );
  }
  const checkpoint = steps[pos]!;
  const title = watching
    ? l.title
    : trying
      ? blind
        ? 'Play it from memory'
        : 'Your turn'
      : hand.corrections
        ? 'You found your way through'
        : blind
          ? 'You played it from memory'
          : 'You found every note';
  const cue = watching
    ? group.why
    : trying
      ? waiting
        ? 'Let the keys come up.'
        : (fix ??
          (hidden
            ? 'Repeat the same notes without the lights. Take your time.'
            : hand.selected.length
              ? 'Add ' + (pending.length ? label(pending) : 'the notes together') + '.'
              : help))
      : hand.corrections
        ? 'Let’s smooth out the move into ' +
          label(steps[start + hand.lastMiss]!.keys) +
          '. Play just that change slowly, then put it back in the phrase.'
        : (observation?.tip ??
          (size === 2 && steps.length > 2
            ? 'Now put those two notes back into the phrase. Keep the change just as easy.'
            : group.apply));
  function rejoin() {
    const from = Math.max(0, Math.min(pos - 2, steps.length - 5));
    watch(from, 5, pos);
  }
  return (
    <section className="teach" data-phase={phase} aria-label="Guided lesson">
      <div className="teach-top">
        <span>
          <Icon name="sparkle" size={17} /> {daily ? 'Timer paused' : 'Piano teacher'}
        </span>
        <button className="quiet" onClick={close}>
          Back to lesson <Icon name="arrow" size={15} />
        </button>
      </div>
      <ol className="teach-rail">
        {['Watch', 'Play', 'Apply'].map((name, i) => (
          <li
            key={name}
            aria-current={i === (watching ? 0 : trying ? 1 : 2) ? 'step' : undefined}
          >
            {i + 1} · {name}
          </li>
        ))}
      </ol>
      <div className="teach-focus">
        <div className="date-line">
          {watching
            ? l.separate
              ? 'Separate example'
              : l.prior
                ? 'Revisit your last tricky spot'
                : plan.saved === chosen
                  ? 'Your saved spot'
                  : 'One small idea'
            : l.title}
        </div>
        <h1 tabIndex={-1} ref={heading}>
          {title}
        </h1>
        <p aria-live="polite">{cue}</p>
      </div>
      {l.study && l.showStaff && !hidden && <Staff study={l.study} cursor={index} />}
      {l.staff && (!blind || !trying) && (
        <div className="read-paper">
          <Sheet
            score={l.staff}
            active={l.staff.steps[index]?.at}
            bar={
              l.staff.start +
              Math.floor((l.staff.steps[index]?.at ?? 0) / l.staff.page.meter)
            }
          />
        </div>
      )}
      {(watching || trying) && (
        <>
          <div className="teach-strip" aria-label="Notes in this group">
            {slice.map((step, i) => (
              <button
                key={step.at}
                disabled={!watching || busy}
                aria-current={index === start + i ? 'step' : undefined}
                data-done={trying && i < hand.cursor}
                onClick={() => {
                  choose(start + i);
                  model(start + i, start + i + 1);
                }}
              >
                <small>{step.label ?? 'Note ' + (start + i + 1)}</small>
                <b>{hidden ? '·' : label(step.keys)}</b>
                {!hidden && step.finger && <small>{step.finger}</small>}
              </button>
            ))}
          </div>
          <div className="teach-caption">
            {watching
              ? playing
                ? playing.label
                : help
              : hidden
                ? 'Lights off'
                : current.held?.length
                  ? 'Keep holding ' + label(current.held) + ' if it’s still down.'
                  : current.keys.length > 1
                    ? screen
                      ? 'Tap each lit key to build the chord.'
                      : 'Play the lit notes together.'
                    : 'One key at a time. The lights will wait for you.'}
          </div>
        </>
      )}
      <div className="read-board" style={{ '--whites': board.whites } as CSSProperties}>
        <Instrument
          preview={screen}
          bindings={board.bindings}
          range={board.range}
          onKey={key}
          selected={trying ? hand.selected : []}
          guide={lit}
          caption={playing ? playing.label : screen ? 'Screen piano' : 'MIDI piano'}
          showBindings={screen && trying}
          sharps={!l.study?.flat}
        >
          {playing
            ? label(lit)
            : trying
              ? Math.min(hand.cursor + 1, slice.length) + ' / ' + slice.length
              : 'Practice only · Unscored'}
        </Instrument>
      </div>
      {!screen && !connectedInput && (
        <p role="alert">
          Reconnect your keyboard or{' '}
          <button
            onClick={() => {
              setScreen(true);
              begin();
            }}
          >
            Use screen piano
          </button>
        </p>
      )}
      <div className="teach-controls">
        {busy ? (
          <button className="primary" onClick={stop}>
            <Icon name="pause" size={16} /> {playing ? 'Stop' : 'Cancel'}
          </button>
        ) : (
          <>
            {watching && (
              <>
                <button className={heard ? '' : 'primary'} onClick={() => model()}>
                  <Icon name="sound" size={17} /> Hear it{speed < 1 ? ' slowly' : ''}
                </button>
                <button className={heard ? 'primary' : ''} onClick={() => begin()}>
                  My turn <Icon name="arrow" size={16} />
                </button>
              </>
            )}
            {trying && (
              <>
                {wrong !== undefined && (
                  <button className="primary" onClick={investigate}>
                    Work through it
                  </button>
                )}
                <button
                  onClick={() => {
                    hide(false);
                    model(Math.max(start, pos - 1), pos + 1);
                  }}
                >
                  <Icon name="sound" size={16} /> Hear this move
                </button>
                <button onClick={() => begin(blind)}>
                  <Icon name="repeat" size={16} /> Restart
                </button>
                <button onClick={() => (blind ? hide(false) : begin(true))}>
                  {blind
                    ? 'Show lights'
                    : hand.cursor
                      ? 'Restart without lights'
                      : 'Hide lights'}
                </button>
              </>
            )}
            {!watching && !trying && (
              <>
                {hand.corrections || observation ? (
                  <button className="primary" onClick={investigate}>
                    Work through it
                  </button>
                ) : size === 2 && steps.length > 2 ? (
                  <button className="primary" onClick={rejoin}>
                    Rejoin phrase <Icon name="arrow" size={16} />
                  </button>
                ) : end < steps.length ? (
                  <button className="primary" onClick={() => watch(end - 1)}>
                    Join the next group <Icon name="arrow" size={16} />
                  </button>
                ) : (
                  <button className="primary" onClick={close}>
                    Continue lesson <Icon name="arrow" size={16} />
                  </button>
                )}
                <button onClick={() => begin(!hand.corrections && !blind)}>
                  {!hand.corrections && !blind ? 'Try from memory' : 'Play again'}
                </button>
                <button onClick={() => model()}>Hear model</button>
                <button onClick={() => void hear(hand.take().notes, 'Your take')}>
                  Hear my take
                </button>
              </>
            )}
          </>
        )}
      </div>

      {watching && !busy && (
        <button className="quiet" onClick={investigate}>
          I’m stuck here · Work through it
        </button>
      )}
      {phase === 'apply' && (
        <div className="teach-remedy">
          {!hand.corrections && !observation && (
            <button className="quiet" onClick={investigate}>
              Work on this spot
            </button>
          )}
          <button className="quiet" aria-expanded={stuck} onClick={() => expand(!stuck)}>
            {stuck ? 'Close extra help' : 'Still tricky?'}
          </button>
          {stuck && (
            <>
              <div className="teach-choices">
                {(['Notes', 'Rhythm', 'Sound'] as const).map((choice) => (
                  <button
                    key={choice}
                    aria-pressed={difficulty === choice}
                    onClick={() => {
                      stop();
                      focusOn(choice);
                    }}
                  >
                    {choice}
                  </button>
                ))}
              </div>
              <p aria-live="polite">
                {difficulty === 'Notes'
                  ? handoff(steps, pos, l)
                  : difficulty === 'Rhythm'
                    ? 'Listen to the spacing on one key. Tap along on your knee, then use the written notes.'
                    : group.listen}
              </p>
              {difficulty === 'Notes' ? (
                checkpoint.keys.length > 1 ? (
                  <button
                    disabled={busy}
                    onClick={() =>
                      void hear(unpack(checkpoint.keys), 'One note at a time')
                    }
                  >
                    Unpack the chord
                  </button>
                ) : (
                  <button disabled={busy} onClick={handleRepair}>
                    Slow this down
                  </button>
                )
              ) : difficulty === 'Rhythm' ? (
                <button
                  disabled={busy}
                  onClick={() => void hear(rhythmOnly(slice, speed), 'Just the rhythm')}
                >
                  Hear just the rhythm
                </button>
              ) : (
                <button disabled={busy} onClick={() => model()}>
                  Hear the phrase
                </button>
              )}
            </>
          )}
        </div>
      )}
      {watching && (
        <div className="teach-listen">
          <Icon name="ear" size={19} />
          <div>
            {group.listen}
            {l.compare && (
              <div className="teach-pair">
                <button
                  disabled={busy}
                  onClick={() => void hear(l.notes, 'Full example')}
                >
                  Full example
                </button>
                <button
                  disabled={busy}
                  onClick={() => void hear(l.compare!.notes, l.compare!.title)}
                >
                  {l.compare.title}
                </button>
                <p>{l.compare.cue}</p>
              </div>
            )}
          </div>
        </div>
      )}
      {watching && (
        <div className="teach-tools">
          <div className="teach-rates" aria-label="Example speed">
            {[0.5, 0.7, 1].map((r) => (
              <button
                key={r}
                disabled={busy}
                aria-pressed={speed === r}
                onClick={() => pace(r)}
              >
                {Math.round(r * 100)}%
              </button>
            ))}
          </div>
          <button className="quiet" aria-expanded={stuck} onClick={() => expand(!stuck)}>
            {stuck ? 'Less detail' : 'Show me how'}
          </button>
        </div>
      )}
      {stuck && watching && (
        <div className="teach-detail">
          <p className="teach-extra">{group.action}</p>
          <div className="teach-choices">
            {checkpoint.keys.length > 1 && (
              <button
                disabled={busy}
                onClick={() => void hear(unpack(checkpoint.keys), 'One note at a time')}
              >
                Unpack the chord
              </button>
            )}
            {slice.length > 1 && (
              <button
                disabled={busy}
                onClick={() => void hear(rhythmOnly(slice, speed), 'Just the rhythm')}
              >
                Hear just the rhythm
              </button>
            )}
          </div>
        </div>
      )}
      {trying && (
        <button className="quiet" onClick={() => watch(start, size, pos)}>
          Back to example
        </button>
      )}
      {!trying && (start > 0 || end < steps.length || (watching && steps.length > 2)) && (
        <div className="teach-tools">
          {start > 0 && (
            <button className="quiet" onClick={() => watch(Math.max(0, start - 4))}>
              <Icon name="previous" size={15} /> Previous
            </button>
          )}
          {watching && size > 2 && steps.length > 2 && (
            <button className="quiet" onClick={() => watch(Math.max(0, pos - 1), 2, pos)}>
              Just two notes
            </button>
          )}
          {size === 2 && (watching || hand.corrections > 0) && steps.length > 2 && (
            <button className="quiet" onClick={rejoin}>
              Rejoin phrase
            </button>
          )}
          {end < steps.length &&
            (watching || hand.corrections > 0 || observation || size === 2) && (
              <button className="quiet" onClick={() => watch(end - 1)}>
                Next group <Icon name="arrow" size={15} />
              </button>
            )}
        </div>
      )}
      {(error || audioPlayer.issue) && <p role="alert">{error || audioPlayer.issue}</p>}
      <div className="teach-foot">
        <button
          className="quiet"
          disabled={saving}
          aria-pressed={bookmarked}
          onClick={mark}
        >
          {bookmarked ? 'Forget saved spot' : 'Start here next time'}
        </button>
        {!daily && (
          <label>
            <input
              type="checkbox"
              checked={!!prefs?.automatic}
              disabled={saving}
              onChange={(e) => void change({ automatic: e.target.checked })}
            />{' '}
            Guide me automatically in lessons
          </label>
        )}
      </div>
    </section>
  );
}
