import { Guide } from '../teaching/Classroom.tsx';
import { expressionLesson } from '../teaching/expression.ts';
import { useState, useMemo, useRef, type CSSProperties } from 'react';
import { store } from '../store/index.ts';
import { useMidiState } from '../midi.ts';
import { useAudition } from '../song/useAudition.ts';
import { clipLength } from '../daily/music.ts';
import type { WriteStudy } from '../daily/lesson.ts';
import type { ClipNote } from '../audio/index.ts';
import { names } from '../curriculum/patterns.ts';
import Icon from '../Icon.tsx';
import { guide, lessons, stages, url, type Lesson } from './course.ts';
import {
  pair,
  initialShape,
  options,
  short,
  focus,
  reading,
  suggestion,
  interpret,
  listeningNote,
} from './music.ts';
import {
  independent,
  midiAttempt,
  musicalityPlan,
  versionId,
  type Version,
} from './plan.ts';
import { useSound, type Sound } from './useSound.ts';
import Play, { type Played } from './Play.tsx';
import './musicality.css';

function SoundButton({
  sound,
  id,
  notes,
  text,
  primary,
  after,
}: {
  sound: Sound;
  id: string;
  notes: ClipNote[];
  text: string;
  primary?: boolean;
  after?: () => void;
}) {
  const active = sound.track === id;
  return (
    <button
      className={primary ? 'primary' : ''}
      aria-pressed={active}
      disabled={sound.busy}
      onClick={() => void sound.play(id, notes, after)}
    >
      <Icon name={active ? 'pause' : 'play'} size={16} />
      {active ? 'Stop' : text}
    </button>
  );
}

function Ribbon({ live }: { live: boolean }) {
  return (
    <svg className="mu-art" aria-hidden="true" viewBox="0 0 380 214" data-live={live}>
      {Array.from({ length: 42 }, (_, i) => {
        const x = i * 8 + 20;
        const y = 107 + 22 * Math.sin(i * 0.16 + 0.7);
        const size =
          4 + 62 * Math.exp(-((i - 12) ** 2) / 31) + 37 * Math.exp(-((i - 30) ** 2) / 25);
        return (
          <g key={i} style={{ '--delay': -i * 0.07 + 's' } as CSSProperties}>
            <line
              x1={x}
              y1={y - size}
              x2={x}
              y2={y + size}
              strokeWidth="3.3"
              strokeLinecap="round"
              stroke={i < 22 ? '#ffcca0' : '#f39ea9'}
              opacity={0.4 + 0.6 * Math.sin((Math.PI * i) / 42)}
            />
            <circle cx={x} cy={y - size - 9} r="1.4" fill="#f5c7b0" />
          </g>
        );
      })}
    </svg>
  );
}

function Editor({
  l,
  shape,
  edit,
  heard,
  hear,
  help,
  hinted,
  sound,
}: {
  l: Lesson;
  shape: number[];
  edit: (values: number[]) => void;
  heard: boolean;
  hear: () => void;
  help: () => void;
  hinted: boolean;
  sound: Sound;
}) {
  const [selected, select] = useState(() => Math.max(0, focus(l, shape)));
  const example = reading(l, l.target),
    mine = reading(l, shape);
  const diff = focus(l, shape);
  const playing = sound.track === 'mine' || sound.track === 'example';
  const now = playing
    ? (sound.track === 'mine' ? mine : example).findLastIndex(
        (n) => n.at <= sound.position
      )
    : -1;
  const offset = l.music.steps.map((_, i) =>
    l.music.steps.slice(0, i).reduce((a, s) => a + s.keys.length, 0)
  );
  const step = playing ? offset.findLastIndex((n) => n <= now) : -1;
  function change(value: number) {
    const next = shape.slice();
    next[selected] = value;
    sound.stop();
    edit(next);
  }
  return (
    <>
      <h2>
        {l.skill === 'Dynamics'
          ? 'Shape the sound'
          : l.skill === 'Phrasing'
            ? 'Shape the timing'
            : l.skill === 'Voicing'
              ? 'Choose the leading voice'
              : 'Plan the pedal'}
      </h2>
      <p>{l.why}</p>
      <div className="mu-editor">
        <div
          className="mu-cells"
          style={{ '--n': Math.min(8, shape.length) } as CSSProperties}
        >
          {l.music.steps.map((s, i) => {
            const value = shape[i]!;
            return (
              <button
                key={i}
                className="mu-cell"
                aria-label={
                  'Group ' +
                  (i + 1) +
                  ', ' +
                  names(s.keys, l.music) +
                  ', ' +
                  short(l, value)
                }
                aria-pressed={selected === i}
                data-play={step === i}
                onClick={() => select(i)}
              >
                <span>{i + 1}</span>
                <span className={'mu-mark mu-' + l.skill}>
                  {l.skill === 'Voicing' ? (
                    s.keys
                      .slice()
                      .reverse()
                      .map((k, j) => (
                        <i
                          key={k}
                          data-bright={
                            value === 1 ||
                            (value === 2 && j === 0) ||
                            (value === 0 && j === s.keys.length - 1) ||
                            (value === 3 && j === 1)
                          }
                        />
                      ))
                  ) : (
                    <i
                      style={
                        {
                          '--amount':
                            (l.skill === 'Dynamics'
                              ? [14, 31, 49, 72, 98]
                              : l.skill === 'Phrasing'
                                ? [27, 39, 61, 80, 100, 50]
                                : [8, 96, 96, 52, 30])[value] + '%',
                        } as CSSProperties
                      }
                    />
                  )}
                </span>
                <b>{names(s.keys, l.music)}</b>
                <small>{short(l, value)}</small>
              </button>
            );
          })}
        </div>
        <div className="mu-row mu-between">
          <strong>
            Group {selected + 1} · {names(l.music.steps[selected]!.keys, l.music)}
          </strong>
          <small>Choose a sound</small>
        </div>
        <div className="mu-row mu-picks">
          {options(l).map((text, i) => (
            <button
              key={i}
              disabled={l.skill === 'Pedalling' && selected === 0 && i === 2}
              aria-pressed={shape[selected] === i}
              onClick={() => change(i)}
            >
              {text}
            </button>
          ))}
        </div>
      </div>
      <div className="mu-row">
        <SoundButton
          primary={!heard}
          sound={sound}
          id="mine"
          notes={mine}
          text="Hear mine"
          after={hear}
        />
        <SoundButton sound={sound} id="example" notes={example} text="Hear model" />
        {l.skill === 'Voicing' && (
          <SoundButton
            sound={sound}
            id="solo"
            notes={reading(l, l.target, 0, true)}
            text="Melody alone"
          />
        )}
        {diff >= 0 && (
          <button
            className="quiet"
            onClick={() => {
              select(diff);
              help();
            }}
          >
            Hint
          </button>
        )}
      </div>
      <p className="mu-hint" role="status">
        {heard && diff === -1
          ? 'That matches the model. Take it to the keys.'
          : diff >= 0 && hinted
            ? suggestion(l, shape, 0)
            : heard
              ? 'Your version differs at group ' +
                (diff + 1) +
                '. Try another sound or keep your interpretation.'
              : 'Tap a group and change its sound. Listen before you play.'}
      </p>
    </>
  );
}
const steps = ['Listen', 'Shape', 'Play', 'Review'];
type Daily = {
  preview: boolean;
  write: WriteStudy;
  leave: (ms: number, saved?: boolean) => void;
};
export default function Session({
  lesson: l,
  daily,
  refresh,
  restart,
}: {
  lesson: Lesson;
  daily?: Daily;
  refresh?: (ts: number) => void;
  restart?: () => void;
}) {
  const [previous] = useState(
    () => musicalityPlan(store.settings, store.sessions, Date.now()).progress[l.index]!
  );
  const [modelFirst] = useState(() => Math.random() < 0.5);
  // Keep the pitch references in named-note questions accurate on review.
  const variant = /\b[A-G]\b/.test(l.question) ? 0 : previous.history.length % 3;
  const comparison = useMemo(
    () => pair(l, modelFirst, variant),
    [l, modelFirst, variant]
  );
  const [phase, setPhase] = useState(0);
  const [heardBoth, both] = useState(false);
  const [answer, choose] = useState<boolean>();
  const [shape, edit] = useState(() => initialShape(l));
  const [hinted, help] = useState(false);
  const [heard, hear] = useState(false);
  const [screen, setScreen] = useState(true);
  const [take, record] = useState<Played>();
  const [saved, keep] = useState<Version>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState('');
  const sound = useSound();
  const midi = useMidiState();
  const device = useAudition();
  const root = useRef<HTMLDivElement>(null);
  const [listened, review] = useState(false);
  const [wipe, restartPlayer] = useState(0);
  const [paused, pause] = useState(false);

  const active = sound.track === 'pair';
  const comparing = active ? (sound.position >= comparison.split ? 1 : 0) : -1;
  const stage = stages[l.stage]!;
  function go(n: number) {
    sound.stop();
    setPhase(n);
    fail('');
    if ((root.current?.getBoundingClientRect().top ?? 0) < 0)
      root.current?.scrollIntoView({ block: 'start' });
  }
  async function playKeys(preview: boolean) {
    sound.stop();
    if (!(await device.prepare(preview))) return;
    setScreen(preview);
    record(undefined);
    review(false);
    restartPlayer((k) => k + 1);
    go(2);
  }
  const performanceNotes = take ? interpret(l, shape, 0, take.take, take.targets) : [];
  const text = take ? listeningNote(l, take.take, shape) : '';
  const matching = focus(l, shape) === -1;
  async function save(clear: boolean) {
    if (!take || !listened || saved || busy) return;
    sound.stop();
    wait(true);
    fail('');
    const v: Version = {
      id: l.id,
      ts: Date.now(),
      source: screen ? 'screen' : 'midi',
      firstTry: answer === true,
      heard: clear,
      help: hinted,
      shape,
      take: take.take,
      targets: take.targets,
    };
    try {
      if (!screen) {
        const attempt = midiAttempt(v, Math.round(clipLength(take.take.notes) * 1000));
        const origin = take.raw[0]!.ts;
        if (daily) await daily.write(attempt, take.raw, origin);
        else await store.saveStudy(attempt, take.raw, origin);
      } else if (!daily) {
        const state = store.settings.musicality;
        await store.writeSettings({
          musicality: { ...state, sketches: [...(state?.sketches ?? []), v] },
        });
      }
      refresh?.(v.ts);
      keep(v);
    } catch {
      fail('Couldn’t save. Your performance is still here. Try again.');
    } finally {
      wait(false);
    }
  }
  function leave() {
    sound.stop();
    if (daily)
      daily.leave(
        saved
          ? Math.round(
              1000 *
                (clipLength(comparison.notes) +
                  clipLength(reading(l, shape)) +
                  clipLength(take!.take.notes) +
                  clipLength(performanceNotes))
            )
          : 0,
        !!saved
      );
  }
  const next = saved
    ? musicalityPlan(store.settings, store.sessions, saved.ts).next.lesson
    : undefined;
  const onward = next === l ? lessons[l.index + 1] : next;
  return (
    <div ref={root} className="mu-session">
      <div className="mu-row mu-between">
        {daily ? (
          <button className="quiet" disabled={busy} onClick={leave}>
            <Icon name="previous" />
            {saved ? 'Finish warm-up' : 'Skip warm-up'}
          </button>
        ) : (
          <span className="mu-label">
            {l.skill} · {l.index + 1} of {lessons.length}
          </span>
        )}
        {phase !== 2 && !saved && (
          <button
            className="quiet"
            disabled={busy || device.busy}
            onClick={() => {
              sound.stop();
              pause(!paused);
            }}
          >
            {paused ? 'Resume' : 'Pause'}
            <Icon name={paused ? 'play' : 'pause'} size={14} />
          </button>
        )}
        {saved && (
          <span className="mu-label">
            {daily?.preview ? 'Unsaved preview' : 'Saved locally'}
          </span>
        )}
      </div>
      {paused ? (
        <section className="mu-panel">
          <h2>Take a moment</h2>
          <p>You can pick up at the same step.</p>
          <button className="primary" onClick={() => pause(false)}>
            Resume lesson
          </button>
        </section>
      ) : (
        <>
          <ol className="mu-road" aria-label="Lesson steps">
            {steps.map((s, i) => (
              <li
                key={s}
                aria-current={phase === i ? 'step' : undefined}
                data-past={phase > i || !!saved}
              >
                {s}
              </li>
            ))}
          </ol>
          {phase === 0 && !sound.track && !sound.busy && !heardBoth && (
            <Guide
              id={'music/' + l.id}
              preview={daily?.preview ?? !midi.connectedInput}
              cue={'Hear two ways to shape this phrase, then try it.'}
              build={() => expressionLesson(l)}
            />
          )}
          {phase === 0 && (
            <section className="mu-panel mu-hero">
              <div className="mu-lead">
                <div>
                  <span className="mu-label">
                    {previous.due >= 0
                      ? 'Review'
                      : previous.retry
                        ? 'Another listen'
                        : stage[0]}{' '}
                    · {l.skill}
                  </span>
                  <h2>{l.title}</h2>
                  <p>{l.question}</p>
                  <div className="mu-row">
                    <SoundButton
                      primary={!heardBoth}
                      sound={sound}
                      id="pair"
                      text={heardBoth ? 'Hear both again' : 'Hear A then B'}
                      notes={comparison.notes}
                      after={() => both(true)}
                    />
                    {sound.busy && <small>Preparing piano…</small>}
                  </div>
                </div>
                <Ribbon live={active} />
              </div>
              <div className="mu-answers">
                {['A', 'B'].map((a, i) => (
                  <button
                    key={a}
                    disabled={!heardBoth || answer !== undefined || active}
                    data-current={comparing === i}
                    data-match={answer !== undefined && (i === 0) === modelFirst}
                    onClick={() => {
                      sound.stop();
                      choose((i === 0) === modelFirst);
                    }}
                  >
                    <b>{a}</b>
                    {comparing === i
                      ? 'Playing'
                      : answer !== undefined
                        ? (i === 0) === modelFirst
                          ? 'Model'
                          : 'Contrast'
                        : i === 0
                          ? 'First version'
                          : 'Second version'}
                  </button>
                ))}
              </div>
              {answer === undefined ? (
                <small role="status">
                  {active
                    ? 'Listening to ' + (comparing === 0 ? 'A' : 'B') + '…'
                    : heardBoth
                      ? 'Choose the version you heard.'
                      : 'Listen to both before choosing. No timer.'}
                </small>
              ) : (
                <div className="mu-stack">
                  <p role="status">
                    <strong>
                      {answer
                        ? 'You heard it.'
                        : (modelFirst ? 'A' : 'B') + ' has the effect.'}
                    </strong>{' '}
                    {variant ? 'Try the same idea in the original key.' : l.why}
                  </p>
                  <div className="mu-row">
                    <button className="primary" onClick={() => go(1)}>
                      Shape it <Icon name="arrow" />
                    </button>
                    <SoundButton
                      sound={sound}
                      id="model"
                      notes={reading(l, l.target, variant)}
                      text="Hear model"
                    />
                    <SoundButton
                      sound={sound}
                      id="other"
                      notes={reading(l, l.contrast, variant)}
                      text="Hear contrast"
                    />
                  </div>
                </div>
              )}
            </section>
          )}
          {phase === 1 && (
            <section className="mu-panel">
              <Editor
                l={l}
                sound={sound}
                shape={shape}
                edit={(v) => {
                  edit(v);
                  hear(false);
                }}
                heard={heard}
                hear={() => hear(true)}
                help={() => help(true)}
                hinted={hinted}
              />
              <div className="mu-row">
                {heard && (
                  <button
                    className="primary"
                    disabled={device.busy}
                    onClick={() =>
                      void playKeys(daily ? daily.preview : !midi.connectedInput)
                    }
                  >
                    {(daily ? daily.preview : !midi.connectedInput)
                      ? 'Play on screen'
                      : 'Play on MIDI'}{' '}
                    <Icon name="arrow" />
                  </button>
                )}
                {!daily && !midi.connectedInput && heard && (
                  <button disabled={device.busy} onClick={() => void playKeys(false)}>
                    Connect MIDI
                  </button>
                )}
                <button className="quiet" onClick={() => go(0)}>
                  Back to listening
                </button>
              </div>
            </section>
          )}
          {phase === 2 && (
            <Play
              key={wipe}
              l={l}
              values={shape}
              screen={screen}
              done={(p) => {
                record(p);
                go(3);
              }}
              exit={() => go(1)}
            />
          )}
          {phase === 3 && take && (
            <section className="mu-panel">
              {!saved ? (
                <>
                  <span className="mu-label">
                    {l.title} · {screen ? 'Screen' : 'MIDI'}
                  </span>
                  <h2>Listen back</h2>
                  <p>{l.listen}</p>
                  {!sound.track &&
                    !sound.busy &&
                    (l.skill === 'Voicing' || l.skill === 'Pedalling') && (
                      <Guide
                        id={'music/' + l.id}
                        preview={screen}
                        auto={false}
                        cue="Try a listening experiment."
                        problem={{
                          at: 0,
                          kind: l.skill === 'Voicing' ? 'balance' : 'pedal',
                          evidence: l.listen,
                        }}
                        build={() => expressionLesson(l)}
                      />
                    )}
                  <div className="mu-row">
                    <SoundButton
                      sound={sound}
                      id="take"
                      notes={performanceNotes}
                      primary={!listened}
                      text={
                        l.skill === 'Phrasing' ? 'Hear my take' : 'Hear with my choices'
                      }
                      after={() => review(true)}
                    />
                    {l.skill !== 'Phrasing' && (
                      <SoundButton
                        sound={sound}
                        id="plain"
                        notes={take.take.notes}
                        text="Plain take"
                      />
                    )}
                    <SoundButton
                      sound={sound}
                      id="model"
                      notes={reading(l, l.target)}
                      text="Model"
                    />
                  </div>
                  <small>
                    {l.skill === 'Phrasing'
                      ? 'Replay uses your own timing and releases.'
                      : 'Replay applies your choices to your timing. The Casio sends fixed loudness and no pedal data.'}
                  </small>
                  {listened && (
                    <>
                      <p role="status">{text}</p>
                      <div className="mu-row">
                        <button
                          className="primary"
                          disabled={busy}
                          onClick={() => void save(true)}
                        >
                          {busy
                            ? 'Saving…'
                            : daily?.preview
                              ? 'I heard it'
                              : 'I heard it · Save'}
                        </button>
                        <button disabled={busy} onClick={() => void save(false)}>
                          Revisit later
                        </button>
                      </div>
                    </>
                  )}
                  <div className="mu-row">
                    <button
                      disabled={busy || device.busy}
                      onClick={() => void playKeys(screen)}
                    >
                      Play again
                    </button>
                    <button disabled={busy} onClick={() => go(1)}>
                      Adjust the sound
                    </button>
                  </div>
                  {screen && (
                    <small>
                      {daily
                        ? 'Daily screen preview · No history'
                        : 'Saved screen versions track listening progress only.'}
                    </small>
                  )}
                </>
              ) : (
                <>
                  <span className="mu-label">{l.title}</span>
                  <h2>
                    {!saved.heard
                      ? 'One idea to revisit'
                      : independent(l, saved)
                        ? 'You heard and shaped it'
                        : matching
                          ? 'A guided reading'
                          : 'Your interpretation'}
                  </h2>
                  <p>
                    {!saved.heard || !matching
                      ? matching
                        ? l.why
                        : suggestion(l, shape, 0)
                      : !independent(l, saved)
                        ? 'Try the same contrast without a hint on a fresh listen.'
                        : l.action}
                  </p>
                  <div className="mu-row">
                    {daily ? (
                      <button className="primary" onClick={leave}>
                        Continue daily <Icon name="arrow" />
                      </button>
                    ) : (
                      <>
                        {independent(l, saved) && onward ? (
                          <a className="action primary" href={url(onward)}>
                            Next · {onward.title} <Icon name="arrow" />
                          </a>
                        ) : (
                          <button className="primary" onClick={restart}>
                            Try again
                          </button>
                        )}

                        <a
                          className="text-link"
                          href={'#/portfolio?take=' + versionId(saved)}
                        >
                          Hear in portfolio <Icon name="arrow" />
                        </a>
                      </>
                    )}
                  </div>
                  {!daily && (
                    <small>
                      Listening and editing progress is separate from live piano control.
                    </small>
                  )}
                </>
              )}
            </section>
          )}
          {(error || sound.error || device.issue) && (
            <p role="alert">{error || sound.error || device.issue}</p>
          )}
          {phase < 2 && (
            <details className="mu-info">
              <summary>{l.skill} · How it works</summary>
              <p>{guide[l.skill]}</p>
              <p>{l.action}</p>
              {l.skill === 'Pedalling' && (
                <p>
                  Here we simulate ringing by extending notes. To practise foot control,
                  use a piano with a pedal.
                </p>
              )}
            </details>
          )}
        </>
      )}
    </div>
  );
}
