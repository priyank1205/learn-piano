import { useEffect, useMemo, useRef, useState } from 'react';
import { parts, url } from './course.ts';
import { type Brief } from './briefs.ts';
import {
  contrast,
  keys,
  model,
  readings,
  rhythmFeedback,
  together,
  type Passage,
} from './music.ts';
import type { State } from './plan.ts';
import {
  answer,
  deliver,
  finishSession,
  ideaCheck,
  keepSession,
  material,
  openSession,
  stages,
  step,
  submit,
  versionUrl,
  type Delivery,
  type Reading,
  type Session,
} from './professional.ts';
import { Score } from './Score.tsx';
import { Playback } from './Professional.tsx';
import PerformanceInput from './PerformanceInput.tsx';
import { usePlayer } from './usePlayer.ts';
import { useSave } from './useSave.ts';

function Changes({ p, notes = false }: { p: Passage; notes?: boolean }) {
  return (
    <div className="ms-slots" aria-label={parts[p.voice] + ' changes'}>
      {p.chords.map((chord, i) => (
        <span key={i}>
          {notes ? p.names[i] : chord}
          <small>
            {p.beats[i]} {p.beats[i] === 1 ? 'beat' : 'beats'}
          </small>
        </span>
      ))}
    </div>
  );
}

export default function BriefRoom({
  state,
  b,
  now,
}: {
  state?: State;
  b: Brief;
  now: number;
}) {
  const [d, set] = useState(() => openSession(state, b, now));
  const [redo, record] = useState<Reading>();
  const [why, explain] = useState('');
  const [again, revise] = useState(false);
  const [live, playLive] = useState<boolean>();
  const [unsaved, retry] = useState<Session>();
  const { pending, error, save } = useSave();
  const player = usePlayer((mode, take) => {
    const next = submit(d, mode, take);
    update(next);
    if (!next.feedback) record(undefined);
    if (next.idea !== d.idea) revise(false);
  });
  const p = useMemo(() => material(d), [d]);
  const phase = step(d);
  const style = readings(p.reading.study);
  const correct = d.guess === p.answer;
  const reading = redo ?? (!d.short ? 'short' : !d.sing ? 'sing' : undefined);
  const compared = d.short && d.sing ? contrast(p.reading, d.short, d.sing) : undefined;
  const writing = live ?? !!player.input;
  const creating = again || !d.idea;
  const busy = pending || player.busy || !!player.run || !!unsaved;
  const active = !!player.run?.line;
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus();
  }, [phase]);
  function update(patch: Partial<Session>) {
    const next = { ...d, ...patch };
    retry(next);
    void save(
      (state, ts) => keepSession(state, { ...next, ts }),
      () => {
        set(next);
        retry(undefined);
      }
    );
  }
  function finish(reflect: Delivery['reflect']) {
    const work = deliver(d, reflect);
    if (!work) return;
    const ts = Date.now();
    void save(
      (s) => finishSession(s, { ...work, ts }),
      () => {
        location.hash = versionUrl(b, ts);
      }
    );
  }
  function play(
    label: string,
    clip: ReturnType<typeof model>,
    patch?: Partial<Session>,
    primary = false
  ) {
    return (
      <button
        type="button"
        className={primary ? 'primary' : ''}
        disabled={busy}
        onClick={() =>
          void player.hear(label, clip, patch ? () => update(patch) : undefined)
        }
      >
        ▶ {label}
      </button>
    );
  }
  const goal =
    phase === 0 ? p.analyse : phase === 1 ? p.intent : phase === 2 ? p.adapt : p.create;
  const currentKey = phase === 2 ? p.adapted.key : phase === 3 ? p.writing.key : d.key;
  return (
    <>
      <ol className="ms-rail" aria-label="Your brief">
        {stages.map((name, i) => (
          <li
            key={name}
            data-past={i < phase}
            aria-current={phase === i ? 'step' : undefined}
          >
            {name}
          </li>
        ))}
      </ol>
      <article className="ms-panel">
        <div className="ms-bar">
          <div className="ms-kicker">
            {b.client} · {keys[d.key]}
            {currentKey !== d.key && ' → ' + keys[currentKey]} ·{' '}
            {d.transfer ? 'Second passage' : 'First passage'}
          </div>
          <small>
            {pending
              ? 'Saving…'
              : error
                ? 'Save needed'
                : d.heard
                  ? 'Saved on this device'
                  : 'Step 1 of 4'}
          </small>
        </div>
        <h1 tabIndex={-1} ref={title} className="ms-pro-title">
          {phase === 0
            ? b.title
            : phase === 1
              ? 'Choose a reading'
              : phase === 2
                ? 'The request changed'
                : 'Make it yours'}
        </h1>
        <p className="ms-direction">{goal}</p>
        {d.feedback && !active && (
          <div role="status" className="ms-coach">
            {d.feedback}
          </div>
        )}
        {phase === 0 && (
          <>
            <div className="ms-actions">
              {play(
                d.heard ? 'Hear again' : 'Hear the score',
                model(p.source),
                d.heard ? undefined : { heard: true },
                !d.heard
              )}
              {d.heard &&
                play(
                  'Isolate ' + parts[p.source.voice].toLowerCase(),
                  model(p.source, 'solo')
                )}
              {d.corrected && play('Slower', model(p.source, 'all', 52))}
            </div>
            <Score p={p.source} labels={correct} />
            {d.heard &&
              (correct ? (
                <>
                  <p className="ms-coach">{p.explanation}</p>
                  <div className="ms-actions">
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={() => update({ analysed: true })}
                    >
                      Try two readings →
                    </button>
                  </div>
                </>
              ) : (
                <div className="ms-answers">
                  {p.options.map((option, i) => (
                    <button
                      key={i}
                      disabled={busy || i === d.guess}
                      onClick={() => update(answer(d, i))}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              ))}
          </>
        )}
        {phase === 1 &&
          (reading ? (
            <>
              <strong>
                {parts[p.reading.voice]} ·{' '}
                {reading === 'short' ? 'A · ' + style.a : 'B · ' + style.b}
              </strong>
              <p>{reading === 'short' ? style.first : style.second}</p>
              {!active && (
                <>
                  <Changes p={p.reading} notes />
                  <div className="ms-actions">
                    {play('Hear an example', model(p.reading, reading))}
                    {redo && (
                      <button disabled={busy} onClick={() => record(undefined)}>
                        Keep earlier take
                      </button>
                    )}
                  </div>
                </>
              )}
              <PerformanceInput
                p={p.reading}
                mode={reading}
                player={player}
                disabled={busy}
              />
            </>
          ) : (
            <>
              <p>
                Listen to both takes with the other voices. Which one fits the request?
              </p>
              <div className="ms-actions">
                {play(
                  (d.heardA ? '✓ ' : '') + 'A · ' + style.a,
                  together(p.reading, d.short!),
                  d.heardA ? undefined : { heardA: true },
                  !d.heardA
                )}
                {play(
                  (d.heardB ? '✓ ' : '') + 'B · ' + style.b,
                  together(p.reading, d.sing!),
                  d.heardB ? undefined : { heardB: true },
                  !!d.heardA && !d.heardB
                )}
              </div>
              {compared && (
                <div className="ms-coach">
                  {compared.message}
                  <br />
                  <small>
                    {style.metric} · A {compared.a}% · B {compared.b}%
                  </small>
                </div>
              )}
              {d.heardA && d.heardB && (
                <form onSubmit={(e) => e.preventDefault()}>
                  <label>
                    What did you hear that helped?
                    <input
                      maxLength={240}
                      value={why}
                      onChange={(e) => explain(e.target.value)}
                      placeholder="I could hear…"
                    />
                  </label>
                  <div className="ms-actions">
                    {(['short', 'sing'] as const).map((r) => (
                      <button
                        type="button"
                        key={r}
                        disabled={busy || !why.trim()}
                        onClick={() =>
                          update({ prefer: r, why: why.trim(), feedback: undefined })
                        }
                      >
                        Choose {r === 'short' ? 'A · ' + style.a : 'B · ' + style.b} →
                      </button>
                    ))}
                  </div>
                </form>
              )}
              <div className="ms-actions">
                <button
                  className="ms-link"
                  disabled={busy}
                  onClick={() => record('short')}
                >
                  Redo A
                </button>
                <button
                  className="ms-link"
                  disabled={busy}
                  onClick={() => record('sing')}
                >
                  Redo B
                </button>
              </div>
            </>
          ))}
        {phase === 2 && (
          <>
            {!active && (
              <>
                <div className="ms-actions">
                  {play('Original', model(p.reading))}
                  {play('New backing', model(p.adapted, 'bed'))}
                  {d.revealed && play('Hear the line', model(p.adapted, 'solo', 56))}
                </div>
                {d.revealed ? (
                  <p>{p.hint}</p>
                ) : (
                  <details>
                    <summary>See the original score</summary>
                    <Score p={p.reading} />
                  </details>
                )}
                <strong>
                  {parts[p.adapted.voice]} · {keys[p.adapted.key]} · Keep the rhythm at
                  your pace
                </strong>
                <Changes p={p.adapted} notes={d.revealed} />
              </>
            )}
            {d.adapted && !active ? (
              <>
                <div className="ms-actions">
                  {play('Your adaptation', together(p.adapted, d.adapted))}
                  <button
                    disabled={busy}
                    onClick={() =>
                      update({ adapted: undefined, retried: true, feedback: undefined })
                    }
                  >
                    Try again
                  </button>
                </div>
                {!d.feedback && (
                  <p>
                    All notes match.{' '}
                    {d.adapted.screen
                      ? 'Try MIDI another day to check the rhythm.'
                      : 'The spacing held together.'}
                  </p>
                )}
                <div className="ms-actions">
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => update({ accepted: true, feedback: undefined })}
                  >
                    {rhythmFeedback(d.adapted) ? 'Keep as practice' : 'Keep this take'} →
                  </button>
                </div>
              </>
            ) : (
              <>
                <PerformanceInput
                  p={p.adapted}
                  mode="echo"
                  reveal={d.revealed}
                  player={player}
                  disabled={busy}
                />
                {!d.revealed && !active && (
                  <div className="ms-actions">
                    <button
                      className="ms-link"
                      disabled={busy}
                      onClick={() => update({ revealed: true })}
                    >
                      Show me how · Guided practice
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}
        {phase === 3 && (
          <>
            {!active && (
              <>
                <strong>
                  {parts[p.writing.voice]} · {keys[p.writing.key]}
                </strong>
                <Changes p={p.writing} />
                <div className="ms-actions">
                  {play('Backing', model(p.writing, 'bed'))}
                  {d.firstIdea && play('First idea', together(p.writing, d.firstIdea))}
                  {d.idea &&
                    play(
                      'My line',
                      together(p.writing, d.idea),
                      d.replayed ? undefined : { replayed: true },
                      !creating && !d.replayed
                    )}
                </div>
                {d.tip && <p className="ms-coach">{p.tip}</p>}
              </>
            )}
            {creating ? (
              <>
                <PerformanceInput
                  p={p.writing}
                  mode={writing ? 'live' : 'sketch'}
                  player={player}
                  disabled={busy}
                  creative
                />
                {!active && (
                  <div className="ms-actions">
                    <button
                      className="ms-link"
                      disabled={busy}
                      onClick={() => playLive(!writing)}
                    >
                      {writing ? 'Sketch at my pace' : 'Try live with backing'}
                    </button>
                    {!d.tip && (
                      <button
                        className="ms-link"
                        disabled={busy}
                        onClick={() => update({ tip: true })}
                      >
                        Give me a hint · Practice
                      </button>
                    )}
                    {again && (
                      <button
                        className="ms-link"
                        disabled={busy}
                        onClick={() => {
                          const check = ideaCheck(d, d.idea!);
                          update({ feedback: check.ok ? undefined : check.text });
                          revise(false);
                        }}
                      >
                        Keep last idea
                      </button>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                {!d.feedback && <p className="ms-coach">{ideaCheck(d, d.idea!).text}</p>}
                {d.replayed && (
                  <p>
                    Did the idea come across? Listen for what you changed against the
                    backing.
                  </p>
                )}
                <div className="ms-actions">
                  {d.replayed && !d.feedback && (
                    <button
                      disabled={busy}
                      className="primary"
                      onClick={() => finish('clear')}
                    >
                      It works · Save
                    </button>
                  )}
                  <button disabled={busy} onClick={() => revise(true)}>
                    Revise my line
                  </button>
                  {d.replayed && (
                    <button disabled={busy} onClick={() => finish('revise')}>
                      Save for more practice
                    </button>
                  )}
                </div>
              </>
            )}
          </>
        )}
        <Playback player={player} />
        {error && (
          <div role="alert">
            {error}{' '}
            {unsaved && (
              <button disabled={pending} onClick={() => update(unsaved)}>
                Retry save
              </button>
            )}
          </div>
        )}
      </article>
      <div className="ms-bar">
        <small>
          Step {phase + 1} of 4 · {b.title}
        </small>
        <a href={url(p.source.study)}>Work through the guided study →</a>
      </div>
    </>
  );
}
