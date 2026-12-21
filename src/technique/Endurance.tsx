import {
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';
import { names } from '../curriculum/patterns.ts';
import { keyboardFor } from '../curriculum/check.ts';
import TakePlayer from '../daily/TakePlayer.tsx';
import { useTake, type Played } from '../exam/useStage.ts';
import Instrument from '../first/Instrument.tsx';
import Icon from '../Icon.tsx';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { useMidiState } from '../midi.ts';
import { store, useProgressStore } from '../store/index.ts';
import { url } from './course.ts';
import {
  best,
  build,
  clockTime,
  endurancePlan,
  judge,
  label,
  ladder,
  lowest,
  rung,
  saveRun,
  starter,
  type EnduranceAttempt,
  type Run,
  type Verdict,
} from './endurance.ts';
import { compactColumns } from './music.ts';
import type { Ease } from './plan.ts';
import '../first/first.css';
import '../curriculum/studio.css';
import './endurance.css';

const time = (s: number) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
type Ended = Played & { verdict: Verdict; ts: number };

function Player({
  run,
  preview,
  done,
  leave,
}: {
  run: Run;
  preview: boolean;
  done: (p: Played, stoppedAt?: number) => void;
  leave: () => void;
}) {
  const take = useTake(run.study, run.bpm, preview, done, (p) => done(p, p.end));
  const { study, span, size } = run;
  const board = keyboardFor(run.lesson.exercise);
  const beat = Math.max(0, take.beat);
  const round = Math.min(run.rounds - 1, Math.floor(beat / span));
  const inside = beat - round * span;
  const breath = take.running && inside >= run.lesson.exercise.beats;
  const index = Math.max(
    0,
    study.steps.findLastIndex((s) => s.at <= beat)
  );
  // During a breath, show how the next round starts.
  const from = breath ? Math.min((round + 1) * size, study.steps.length - 1) : index;
  const left = Math.max(0, Math.ceil(((study.beats - beat) * 60) / run.bpm));
  return (
    <div className="study tc tc-player">
      <div className="study-top">
        <button className="quiet" onClick={take.running ? take.halt : leave}>
          <Icon name="previous" size={15} /> Endurance
        </button>
        <span>
          {run.lesson.title} · {run.bpm} bpm
        </span>
      </div>
      <section className="tc-stage en-stage">
        <div className="en-now" aria-live="polite">
          <small className="tc-label">
            {take.running
              ? 'Round ' + (round + 1) + ' of ' + run.rounds
              : run.rounds + ' rounds'}
          </small>
          <h2>
            {take.count
              ? take.count
              : !take.running
                ? 'Ready when you are'
                : breath
                  ? 'Let go'
                  : 'Keep it easy'}
          </h2>
          <p>
            {breath
              ? 'Drop your hands in your lap. Come back in on the next downbeat.'
              : take.running
                ? 'Loose wrist, quiet shoulders. Stop as soon as anything tightens.'
                : 'Play each round, then take one bar off the keys. The click keeps going.'}
          </p>
        </div>
        <div className="tc-strip">
          {study.steps.slice(from, from + 5).map((step, i) => (
            <div key={step.at} aria-current={!i ? 'step' : undefined}>
              <small>{i ? '·' : breath || !take.running ? 'First' : 'Now'}</small>
              <b>{names(step.keys, study)}</b>
              <span>
                {[study.fingers[from + i]!.left, study.fingers[from + i]!.right]
                  .filter(Boolean)
                  .map((g) => g!.split('').join('+'))
                  .join(' · ')}
              </span>
            </div>
          ))}
        </div>
        <ol className="en-rounds" aria-hidden="true">
          {Array.from({ length: run.rounds }, (_, r) => (
            <li
              key={r}
              style={
                {
                  '--done':
                    Math.max(
                      0,
                      Math.min(1, (beat - r * span) / run.lesson.exercise.beats)
                    ) * 100,
                } as CSSProperties
              }
            />
          ))}
        </ol>
        <div className="tc-row tc-center">
          {take.running ? (
            <button onClick={take.halt}>Stop · {time(left)} left</button>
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
        {take.error && <p role="alert">{take.error}</p>}
      </section>
      <div
        className={preview && board.whites > 13 ? 'tc-wide' : undefined}
        style={
          {
            '--whites': board.whites,
            '--row-keys': compactColumns(board.range[0], board.whites),
          } as CSSProperties
        }
      >
        <Instrument
          preview={preview}
          onKey={take.play}
          guide={breath ? [] : study.steps[from]!.keys}
          range={board.range}
          bindings={board.bindings}
          sharps={!study.flat}
          caption={preview ? 'Screen · Unsaved' : 'MIDI · Connected'}
        />
      </div>
    </div>
  );
}

function Rounds({ verdict, run }: { verdict: Verdict; run: Run }) {
  return (
    <ol className="en-chart" aria-label="Notes on time in each round">
      {Array.from({ length: run.rounds }, (_, i) => {
        const r = verdict.rounds[i];
        const share = r ? r.onTime / r.total : 0;
        const text = r
          ? 'Round ' +
            (i + 1) +
            ' · ' +
            r.onTime +
            ' of ' +
            r.total +
            ' on time' +
            (r.sd === undefined ? '' : ' · ' + r.sd + ' ms variation')
          : 'Round ' + (i + 1) + ' · Not played';
        return (
          <li key={i} title={text} aria-label={text} data-played={!!r}>
            <i style={{ height: Math.max(3, share * 100) + '%' }} />
            <small>{i + 1}</small>
          </li>
        );
      })}
    </ol>
  );
}

function Recap({
  run,
  ended,
  preview,
  leave,
  again,
  visitRef,
}: {
  run: Run;
  ended: Ended;
  preview: boolean;
  leave: () => void;
  again: () => void;
  visitRef: RefObject<string | undefined>;
}) {
  const { verdict, take } = ended;
  const [ease, feel] = useState<Ease>();
  const [state, move] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const silent = !take.notes.length;
  async function save(value: Ease) {
    const ms = Math.max(0, ended.end - ended.origin);
    const attempt = saveRun(run, verdict, value, take, ended.ts, ms);
    move('saving');
    try {
      visitRef.current = await store.saveStudy(
        attempt,
        ended.events,
        ended.origin,
        visitRef.current
      );
      move('saved');
    } catch {
      move('failed');
    }
  }
  function choose(value: Ease) {
    feel(value);
    if (!preview) void save(value);
  }
  const next = Math.min(
    ladder.length - 1,
    ladder.findIndex((s) => s === run.seconds) + 1
  );
  return (
    <div className="study tc">
      <section className="study-end tc-end">
        <small className="tc-label">
          {preview
            ? 'Screen preview · No MIDI credit'
            : state === 'saving'
              ? 'Saving…'
              : state === 'failed'
                ? 'Save interrupted'
                : state === 'saved'
                  ? 'Saved on this device'
                  : silent
                    ? 'Nothing saved'
                    : 'Before you save'}
        </small>
        <h1>
          {silent
            ? 'No notes heard'
            : !ease
              ? 'How did that feel?'
              : ease === 'stop'
                ? 'Stop here for today'
                : ease === 'tense'
                  ? 'Take a break'
                  : verdict.title}
        </h1>
        <p role="status">
          {silent
            ? 'Check the MIDI indicator, then start after the count-in.'
            : !ease
              ? 'Think about your forearms, wrists and shoulders in the last round.'
              : ease === 'stop'
                ? 'Stop playing if you feel pain. If symptoms persist, seek advice from a qualified health professional.'
                : ease === 'tense'
                  ? 'Rest your hands. Next time this movement starts one step shorter.'
                  : verdict.message}
        </p>
        {!silent && !ease && (
          <div className="tc-row tc-center">
            <button className="primary" onClick={() => choose('easy')}>
              Comfortable
            </button>
            <button onClick={() => choose('tense')}>A little tense</button>
            <button onClick={() => choose('stop')}>Pain · Stop</button>
          </div>
        )}
        {state === 'failed' && (
          <p role="alert">
            Couldn’t save your run.{' '}
            <button onClick={() => ease && void save(ease)}>Retry save</button>
          </p>
        )}
        {ease && verdict.rounds.length > 0 && <Rounds verdict={verdict} run={run} />}
        {ease === 'easy' && verdict.held && run.seconds < ladder.at(-1)! && (
          <small>Next time · {label(ladder[next]!)}. One long run a day is enough.</small>
        )}
        {(ease || silent) && (
          <div className="tc-row tc-center">
            <button className="primary" disabled={state === 'saving'} onClick={leave}>
              Back to endurance <Icon name="arrow" size={15} />
            </button>
            {(silent || (ease === 'easy' && !verdict.held)) && (
              <button disabled={state === 'saving'} onClick={again}>
                Try again
              </button>
            )}
          </div>
        )}
        {ease === 'easy' && !silent && (
          <details className="tc-listen">
            <summary>Listen back</summary>
            <TakePlayer latest={take} latestLabel={{ title: 'Your run' }} />
          </details>
        )}
      </section>
    </div>
  );
}

function Past({ all }: { all: EnduranceAttempt[] }) {
  if (!all.length) return null;
  const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
  return (
    <details className="tc-map">
      <summary>
        <Icon name="clock" />
        <b>Earlier runs</b>
        <small>Longest held · {label(best(all))}</small>
        <Icon name="next" size={16} />
      </summary>
      {all.slice(0, 12).map((a) => (
        <div className="en-past" key={a.ts}>
          <span>
            {label(a.technique.endurance.seconds)} · {a.bpm} bpm
            <small>{a.technique.message}</small>
          </span>
          <small>{day.format(a.ts)}</small>
        </div>
      ))}
    </details>
  );
}

export default function Endurance({ header }: { header: ReactNode }) {
  const s = useProgressStore();
  const clock = usePracticeTime();
  const [updated, refresh] = useState(0);
  const now = Math.max(clock, updated);
  const device = useMidiState();
  const visitRef = useRef<string | undefined>(undefined);
  const plan = endurancePlan(s.sessions, now, s.settings.technique);
  const fallback = {
    lesson: starter,
    bpm: Math.round(starter.exercise.bpm! * 0.75),
  };
  const [picked, pick] = useState('');
  const choice =
    plan.options.find((o) => o.lesson.id === picked) ?? plan.pick ?? fallback;
  const seconds = ladder[rung(plan.all, choice)]!;
  const [playing, play] = useState<{ run: Run; preview: boolean; key: number }>();
  const [ended, end] = useState<Ended>();
  const run = build(choice.lesson, seconds, choice.bpm);
  const start = (preview: boolean) => {
    end(undefined);
    play((p) => ({ run, preview, key: (p?.key ?? 0) + 1 }));
    window.scrollTo(0, 0);
  };
  const leave = () => {
    end(undefined);
    play(undefined);
    refresh(Date.now());
    window.scrollTo(0, 0);
  };
  if (playing && ended)
    return (
      <Recap
        run={playing.run}
        ended={ended}
        preview={playing.preview}
        leave={leave}
        again={() => start(playing.preview)}
        visitRef={visitRef}
      />
    );
  if (playing)
    return (
      <Player
        key={playing.key}
        run={playing.run}
        preview={playing.preview}
        leave={leave}
        done={(p, stoppedAt) => {
          end({
            ...p,
            ts: Date.now(),
            verdict: judge(playing.run, p.events, p.origin, store.settings, stoppedAt),
          });
          window.scrollTo(0, 0);
        }}
      />
    );
  const longest = best(plan.all, choice.lesson.id);
  return (
    <section className="tc tc-home">
      {header}
      <section className="tc-hero">
        <div className="tc-copy">
          <small className="tc-label">Endurance · {label(seconds)}</small>
          <h2>{plan.pause ? 'Give your hands a rest' : 'Stay easy for longer'}</h2>
          <p>
            {plan.pause
              ? 'Skip playing today if you’re in pain. Come back when comfortable.'
              : plan.today
                ? 'You’ve held a run today. Let it settle and come back another day.'
                : 'Repeat something you already play well, a little below your best speed. The goal is a last round that feels like the first.'}
          </p>
          {!plan.pause && (
            <>
              <div className="tx-aim">
                {choice.bpm} bpm <i /> {run.rounds} rounds <i /> {time(clockTime(run))}
              </div>
              <div className="tc-row">
                {device.connectedInput && (
                  <button className="primary" onClick={() => start(false)}>
                    <Icon name="play" size={16} /> Start on MIDI
                  </button>
                )}
                <button
                  className={device.connectedInput ? '' : 'primary'}
                  onClick={() => start(true)}
                >
                  <Icon name="piano" size={16} /> Try on screen
                </button>
              </div>
            </>
          )}
        </div>
        <ol className="en-ladder" aria-label="Run lengths">
          {ladder.slice(lowest(choice)).map((step) => (
            <li
              key={step}
              aria-current={step === seconds ? 'step' : undefined}
              data-held={step <= longest}
            >
              {label(step)}
            </li>
          ))}
        </ol>
      </section>
      <section className="tc-panel">
        {plan.options.length ? (
          <div className="tc-selects en-select">
            <label>
              Movement
              <select value={choice.lesson.id} onChange={(e) => pick(e.target.value)}>
                {plan.options.map((o) => (
                  <option key={o.lesson.id} value={o.lesson.id}>
                    {o.lesson.title} · {o.bpm} bpm
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : (
          <p>
            You can try this one now: {starter.title}. Pass a technique study comfortably
            and it will appear here.{' '}
            <a className="text-link" href={url(starter)}>
              Open the study <Icon name="arrow" size={15} />
            </a>
          </p>
        )}
        <small>
          The time grows after an even, comfortable run and drops back after a tense one.
        </small>
      </section>
      <Past all={plan.all} />
    </section>
  );
}
