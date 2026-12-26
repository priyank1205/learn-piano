import { useEffect, useRef, useState } from 'react';
import { keyboardRange } from '../curriculum/check.ts';
import Instrument from '../first/Instrument.tsx';
import { store } from '../store/index.ts';
import { keyName } from '../theory.ts';
import { briefs, parts, studio, type Study } from './course.ts';
import {
  readings,
  contrast,
  keys,
  mismatch,
  model,
  passage,
  response,
  rhythmFeedback,
  together,
  writing,
  type Passage,
  type Take,
} from './music.ts';
import {
  clearDraft,
  finish,
  record,
  saveDraft,
  skills,
  standing,
  start,
  type Draft,
  type Phase,
  type Work,
} from './plan.ts';
import type { Mode } from './player.ts';
import { Score } from './Score.tsx';
import { usePlayer, type Player } from './usePlayer.ts';
import { useSave } from './useSave.ts';
import '../first/first.css';

function Playing({ player, reveal }: { player: Player; reveal: boolean }) {
  const { run, beat, play, halt } = player;
  const line = run!.line!;
  const { p, mode, count } = line;
  const style = readings(p.study);
  const live = mode === 'live',
    echo = mode === 'echo' && !reveal,
    creative = live || mode === 'sketch';
  const index = live ? p.starts.findLastIndex((n) => beat >= n) : count;
  const board = creative
    ? keyboardRange(53, 84)
    : keyboardRange(
        Math.max(36, Math.min(...p.target) - 3),
        Math.min(96, Math.max(...p.target) + 3)
      );
  const cue =
    live && beat < 0
      ? 'Count in · ' + Math.min(4, Math.ceil(-beat))
      : index >= p.target.length
        ? 'Release the last key'
        : creative
          ? 'Play over ' + p.chords[index]
          : echo
            ? 'Find note ' + (index + 1)
            : p.names[index];
  return (
    <>
      <h2>
        {mode === 'short'
          ? 'A · ' + style.a
          : mode === 'sing'
            ? 'B · ' + style.b
            : live
              ? 'Play with the backing'
              : echo
                ? 'Play the line you heard'
                : 'One note per chord'}
      </h2>
      <div className="ms-slots" aria-label="Changes">
        {p.chords.map((chord, i) => (
          <span
            key={i}
            aria-current={i === index ? 'step' : undefined}
            data-past={i < index}
          >
            {creative ? chord : echo ? i + 1 : p.names[i]}
          </span>
        ))}
      </div>
      <Instrument
        preview={!line.port}
        onKey={play}
        range={board.range}
        bindings={board.bindings}
        showBindings={!line.port}
        guide={
          !creative && !echo && p.target[index] !== undefined ? [p.target[index]!] : []
        }
        caption={line.port ? 'MIDI' : 'Screen piano'}
      >
        <span aria-live="polite">{cue}</span>
      </Instrument>
      <div className="ms-actions">
        <button onClick={halt}>Stop this try</button>
        <small>
          {live
            ? 'Play at least once per change. Extra notes are welcome.'
            : 'Play one note at a time. Release the last key to finish.'}
        </small>
      </div>
    </>
  );
}

function Recap({ w, study, daily }: { w: Work; study: Study; daily: boolean }) {
  const r = record(w);
  const status = standing(store.settings.musicianship, study, w.ts);
  const first = r.checks.findIndex((v) => !v);
  const tips = [
    'Sing the hidden line, then check just the change you missed.',
    'Explain the change aloud before choosing an answer.',
    'Make A shorter and let B sing through every join.',
    'Plan one note per change, then try it with the backing.',
  ];
  return (
    <div className="ms-panel">
      <div className="ms-kicker">
        {keys[w.key]} · {study.title}
      </div>
      <h1>
        {!r.midi
          ? 'Sketch saved'
          : r.transfer && r.clean
            ? 'You carried it into a new key'
            : 'Study saved'}
      </h1>
      <div className="ms-slots">
        {skills.map((s, i) => (
          <span key={s} data-past={r.checks[i]}>
            {s}
            <small>{r.checks[i] ? 'Met the brief' : 'Revisit'}</small>
          </span>
        ))}
      </div>
      <p>
        {!r.midi
          ? 'This included screen practice. Play every step on MIDI to start an independent check.'
          : first >= 0
            ? tips[first]
            : status.hint}
      </p>
      <div className="ms-actions">
        <a className="action primary" href={daily ? '#/daily' : studio}>
          {daily ? 'Reflect & finish' : 'Back to musicianship'} →
        </a>
        <a className="text-link" href={studio + '?listen=' + w.id}>
          Hear my work
        </a>
      </div>
    </div>
  );
}

export function Practice({
  study,
  now,
  daily,
}: {
  study: Study;
  now: number;
  daily: boolean;
}) {
  const state = store.settings.musicianship;
  const [d, set] = useState<Draft>(
    () => standing(state, study, now).draft ?? start(state, study, now)
  );
  const [done, complete] = useState<Work>();
  const [heard, mark] = useState<string[]>([]);
  const [note, say] = useState('');
  const [wrong, show] = useState<Take>();
  const [reveal, revealNotes] = useState(false);
  const [changing, change] = useState(false);
  const [selected, select] = useState(d.key);
  const { pending, error, save } = useSave();
  const p = passage(study, d.key, d.transfer);
  const compose = writing(p);
  const style = readings(study);
  const phase = d.phase;
  const player = usePlayer(receive);
  const { run, issue, hear, listen, halt, input, busy, prepare } = player;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [phase, done]);
  function update(patch: Partial<Draft>, after?: () => void) {
    const next = { ...d, ...patch };
    void save(
      (s, stamp) => saveDraft(s, { ...next, ts: stamp }),
      () => {
        set(next);
        after?.();
      }
    );
  }
  function next(phase: Phase, patch: Partial<Draft> = {}) {
    update({ ...patch, phase }, () => {
      say('');
      show(undefined);
      mark([]);
      revealNotes(false);
    });
  }
  function play(label: string, notes: Take['notes']) {
    return (
      <button
        onClick={() =>
          void hear(label, notes, () => mark((h) => [...new Set([...h, label])]))
        }
      >
        {label}
      </button>
    );
  }
  function recordLine(score: Passage, mode: Mode) {
    say('');
    show(undefined);
    void listen(score, mode);
  }
  function receive(mode: Mode, take: Take) {
    if (mode === 'sketch' || mode === 'live') {
      if (mode === 'sketch' && take.notes.length !== p.target.length) {
        say('Try one note per change, with no extra keys.');
        return;
      }
      mark((h) => h.filter((x) => x !== 'Hear my line'));
      update({ idea: take, firstIdea: d.firstIdea ?? d.idea });
      return;
    }
    const miss = mismatch(p, take.notes);
    if (miss || take.notes.length !== p.target.length || take.matched === false) {
      show(take);
      say(miss?.message ?? 'One extra or missing note. Try one attack for each change.');
      if (mode === 'echo') update({ misses: (d.misses ?? 0) + 1 });
      return;
    }
    if (mode === 'echo') update({ echo: take });
    else {
      mark((h) => h.filter((x) => x !== (mode === 'short' ? 'Hear my A' : 'Hear my B')));
      update({ [mode]: take });
    }
  }
  function finishWork(reflect: Work['reflect']) {
    const { echo, analysis, short, sing, prefer, idea } = d;
    if (
      !echo ||
      analysis !== p.answer ||
      !short ||
      !sing ||
      !prefer ||
      !idea ||
      !heard.includes('Hear my line')
    )
      return;
    const w: Work = {
      ...d,
      echo,
      analysis,
      short,
      sing,
      prefer,
      idea,
      reflect,
      ts: Date.now(),
    };
    void save(
      (s) => finish(s, w),
      () => complete(w)
    );
  }
  function reset() {
    const next = start(state, study, Date.now(), selected);
    void save(
      (s) => clearDraft(s, d.id),
      () => {
        set(next);
        change(false);
        mark([]);
        show(undefined);
        say('');
        revealNotes(false);
      }
    );
  }
  if (done) return <Recap w={done} study={study} daily={daily} />;
  const main =
    phase === 0
      ? d.echo
        ? 'You found the line'
        : 'Listen for the ' + parts[p.voice].toLowerCase()
      : phase === 1
        ? 'Name what changed'
        : phase === 2
          ? 'Shape the same line twice'
          : 'Write a new top line';
  const locked = !!run || busy;
  const track = run?.label;
  const both = !!d.short && !!d.sing;
  const analysisDone = d.analysis === p.answer;
  const missed = wrong && mismatch(p, wrong.notes);
  const recovery = missed
    ? model(p, 'solo', 56).slice(Math.max(0, missed.index - 1), missed.index + 2)
    : [];
  const responseResult = d.idea ? response(compose, d.idea) : undefined;
  return (
    <>
      <div className="ms-bar">
        <span>
          {study.title} · {keys[d.key]} {d.transfer ? '· Transfer check' : ''}
        </span>
        <button
          className="ms-link"
          onClick={() => change((v) => !v)}
          disabled={locked || pending}
        >
          {changing ? 'Cancel' : 'Change key'}
        </button>
      </div>
      {changing && (
        <div className="ms-panel">
          <label>
            Choose a home note{' '}
            <select value={selected} onChange={(e) => select(Number(e.target.value))}>
              {keys.map((name, i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <p>
            Starting again clears this unfinished study. Your saved recordings stay here.
          </p>
          <button disabled={pending || locked} onClick={reset}>
            Start again in {keys[selected]}
          </button>
        </div>
      )}
      <ol className="ms-rail">
        {skills.map((s, i) => (
          <li
            key={s}
            aria-current={i === phase ? 'step' : undefined}
            data-past={i < phase}
          >
            {i < phase ? '✓' : i + 1} · {s}
          </li>
        ))}
      </ol>
      <div className="ms-panel">
        {run?.line ? (
          <Playing player={player} reveal={reveal} />
        ) : (
          <>
            <h1 ref={heading} tabIndex={-1}>
              {main}
            </h1>
            {locked ? (
              <div className="ms-listening">
                <Score
                  p={phase === 3 ? compose : p}
                  hidden={phase === 0 && !d.echo && !reveal}
                  labels={phase !== 1 || analysisDone}
                  active={
                    run &&
                    [
                      'Hear the phrase',
                      'Isolate the line',
                      'Play all voices',
                      'Hear the backing',
                    ].includes(run.label)
                      ? p.starts.findLastIndex((n) => n <= player.beat)
                      : -1
                  }
                />
                <div className="ms-actions">
                  <button onClick={halt}>Stop</button>
                  <span role="status">{busy ? 'Preparing piano…' : track}</span>
                </div>
              </div>
            ) : (
              <fieldset disabled={pending || changing}>
                {phase === 0 && (
                  <>
                    {!d.echo ? (
                      <>
                        <p>
                          {d.transfer
                            ? 'Follow the ' +
                              parts[p.voice].toLowerCase() +
                              ' in this new key. Match the spacing at your own pace.'
                            : study.focus}
                        </p>
                        <Score p={p} hidden={!reveal} labels={false} />
                        <div className="ms-actions">
                          {!heard.includes('Hear the phrase') ? (
                            <button
                              className="primary"
                              onClick={() =>
                                void hear('Hear the phrase', model(p), () =>
                                  mark((h) => [...h, 'Hear the phrase'])
                                )
                              }
                            >
                              ▶ Hear the phrase
                            </button>
                          ) : (
                            <>
                              <button
                                className="primary"
                                onClick={() => recordLine(p, 'echo')}
                              >
                                {reveal ? 'Follow the lights' : 'Play it back'}
                              </button>
                              {play('Hear the phrase', model(p))}
                            </>
                          )}
                          {play('Hear home', [{ at: 0, pitch: p.tonic, duration: 0.85 }])}
                        </div>
                        <details>
                          <summary>Help me hear it</summary>
                          <p>
                            Listen to one part or reveal the notes. Either option makes
                            this a guided attempt.
                          </p>
                          <div className="ms-actions">
                            <button
                              onClick={() =>
                                update(
                                  { helped: true },
                                  () =>
                                    void hear('Isolate the line', model(p, 'solo', 60))
                                )
                              }
                            >
                              Isolate the line
                            </button>
                            <button
                              onClick={() =>
                                update({ helped: true }, () => revealNotes(true))
                              }
                            >
                              Show the notes
                            </button>
                          </div>
                        </details>
                        {(d.helped || !!d.misses) && (
                          <small>
                            Guided practice · Use a fresh example for an independent
                            check.
                          </small>
                        )}
                      </>
                    ) : (
                      <>
                        <Score p={p} labels={false} />
                        <p>
                          {rhythmFeedback(d.echo) ??
                            'Now follow that line while the other two are sounding.'}
                        </p>
                        {rhythmFeedback(d.echo) && (
                          <div className="ms-actions">
                            {play(
                              'Tap along',
                              model(p, 'solo', 60).map((n) => ({ ...n, pitch: p.tonic }))
                            )}
                            <button
                              onClick={() => update({ echo: undefined, helped: true })}
                            >
                              Try the rhythm again
                            </button>
                          </div>
                        )}
                        <div className="ms-actions">
                          <button className="primary" onClick={() => next(1)}>
                            Explore the harmony →
                          </button>
                          {play('Play all voices', model(p))}
                          {play('Hear my echo', d.echo.notes)}
                        </div>
                      </>
                    )}
                  </>
                )}
                {phase === 1 && (
                  <>
                    <p>{p.question}</p>
                    <Score p={p} labels={analysisDone} />
                    {!analysisDone ? (
                      <div className="ms-answers">
                        {p.options.map((answer, i) => (
                          <button
                            key={answer}
                            disabled={d.analysis === i}
                            onClick={() =>
                              update({
                                analysis: i,
                                guesses: (d.guesses ?? 0) + Number(i !== p.answer),
                              })
                            }
                          >
                            {answer}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <>
                        <strong>{p.options[p.answer]}</strong>
                        <p>{p.explanation}</p>
                      </>
                    )}
                    {!analysisDone && d.analysis !== undefined && (
                      <p role="status">Listen again. {study.focus}</p>
                    )}
                    <div className="ms-actions">
                      {analysisDone && (
                        <button className="primary" onClick={() => next(2)}>
                          Try two readings →
                        </button>
                      )}
                      {play('Play all voices', model(p))}
                      {play('Hear the bass', model({ ...p, voice: 0 }, 'solo'))}
                      {play('Hear the inner voice', model({ ...p, voice: 1 }, 'solo'))}
                    </div>
                  </>
                )}
                {phase === 2 && (
                  <>
                    <p>
                      {!d.short
                        ? 'A · ' + style.first
                        : !d.sing
                          ? 'B · ' + style.second
                          : 'Listen to your two readings. Which makes the arrival feel more convincing?'}
                    </p>
                    <div className="ms-slots">
                      {p.names.map((n, i) => (
                        <span key={i}>{n}</span>
                      ))}
                    </div>
                    {!both ? (
                      <div className="ms-actions">
                        <button
                          className="primary"
                          onClick={() => recordLine(p, d.short ? 'sing' : 'short')}
                        >
                          {d.short ? 'Play B · ' + style.b : 'Play A · ' + style.a}
                        </button>
                        {play(
                          d.short ? 'Hear model B' : 'Hear model A',
                          model(p, d.short ? 'sing' : 'short')
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="ms-actions">
                          {play('Hear my A', together(p, d.short!))}
                          {play('Hear my B', together(p, d.sing!))}
                        </div>
                        <p>{contrast(p, d.short!, d.sing!).message}</p>
                        <details>
                          <summary>What changed?</summary>
                          <p>
                            {style.metric} · A {contrast(p, d.short!, d.sing!).a}% · B{' '}
                            {contrast(p, d.short!, d.sing!).b}%. Listen for the effect on
                            the line. Timing alone can’t judge your interpretation.
                          </p>
                          <div className="ms-actions">
                            <button onClick={() => recordLine(p, 'short')}>Redo A</button>
                            <button onClick={() => recordLine(p, 'sing')}>Redo B</button>
                          </div>
                        </details>
                        {heard.includes('Hear my A') && heard.includes('Hear my B') ? (
                          <div className="ms-actions">
                            <button
                              className="primary"
                              onClick={() => next(3, { prefer: 'short' })}
                            >
                              I prefer A →
                            </button>
                            <button onClick={() => next(3, { prefer: 'sing' })}>
                              I prefer B →
                            </button>
                          </div>
                        ) : (
                          <small>Hear both takes to choose your reading.</small>
                        )}
                      </>
                    )}
                  </>
                )}
                {phase === 3 && (
                  <>
                    <p>{briefs[study.task]}</p>
                    <div className="ms-slots">
                      {p.chords.map((c, i) => (
                        <span key={i}>{c}</span>
                      ))}
                    </div>
                    {!d.idea ? (
                      <>
                        <p>{study.tryThis}</p>
                        <small>
                          Sketch one note per chord at your pace. For the live take, wait
                          for four clicks, then play over the two lower parts.
                        </small>
                      </>
                    ) : (
                      <>
                        <div className="ms-notes">
                          {d.idea.notes.map((n) => keyName(n.pitch)).join(' · ')}
                        </div>
                        <p role="status">{responseResult!.text}</p>
                        <div className="ms-actions">
                          {play('Hear my line', together(compose, d.idea))}
                          {d.firstIdea &&
                            play('Compare first try', together(compose, d.firstIdea))}
                        </div>
                        {heard.includes('Hear my line') && (
                          <div className="ms-actions">
                            {responseResult!.ok && (
                              <button
                                className="primary"
                                onClick={() => finishWork('clear')}
                              >
                                I hear it · Save
                              </button>
                            )}
                            <button onClick={() => finishWork('again')}>
                              Save for more practice
                            </button>
                          </div>
                        )}
                      </>
                    )}
                    <div className="ms-actions">
                      <button
                        className={!d.idea ? 'primary' : ''}
                        onClick={() => recordLine(compose, 'sketch')}
                      >
                        {d.idea ? 'Revise slowly' : 'Sketch slowly'}
                      </button>
                      <button onClick={() => recordLine(compose, 'live')}>
                        Play live · 76 bpm
                      </button>
                      {play('Hear the backing', model(compose, 'bed'))}
                    </div>
                    <details>
                      <summary>Show the original voices</summary>
                      <Score p={compose} />
                      <p>
                        The new line replaces the highest part. Live feedback follows the
                        first attack at each change. Use your ears to decide what sounds
                        convincing.
                      </p>
                    </details>
                  </>
                )}
                {note && <p role="status">{note}</p>}
                {wrong && (
                  <div className="ms-actions">
                    {play('Hear that try', wrong.notes)}
                    {missed && phase === 0 && (
                      <button
                        onClick={() =>
                          update(
                            { helped: true },
                            () =>
                              void hear(
                                'Hear the change',
                                recovery.map((n) => ({
                                  ...n,
                                  at: n.at - recovery[0]!.at,
                                }))
                              )
                          )
                        }
                      >
                        Hear change {missed.index + 1} slowly
                      </button>
                    )}
                  </div>
                )}
              </fieldset>
            )}
          </>
        )}
        {issue && <p role="alert">{issue}</p>}
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="ms-bar">
        <small>{input ? 'MIDI · ' + input.name : 'Screen piano · Sketches only'}</small>
        {!input && !locked && (
          <button
            disabled={pending}
            className="ms-link"
            onClick={() => void prepare(false)}
          >
            Connect MIDI
          </button>
        )}
      </div>
    </>
  );
}
