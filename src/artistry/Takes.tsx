import { useEffect, useEffectEvent, useState } from 'react';
import Instrument, { type KeyInput } from '../first/Instrument.tsx';
import '../first/first.css';
import { midi, useMidiState } from '../midi.ts';
import { useAudition } from '../song/useAudition.ts';
import { usePlayer } from '../musicianship/usePlayer.ts';
import { Phrase } from './take.ts';
import { isPair, order, valid, type Project, type Send, type Take } from './plan.ts';

export function RecordPhrase({ project: p, send }: { project: Project; send: Send }) {
  const { busy, issue, prepare, stop } = useAudition();
  const port = useMidiState().connectedInput;
  const [run, set] = useState<Phrase>();
  const [warning, warn] = useState('');
  const [, paint] = useState(0);
  const [take, review] = useState<Take>();
  function cancel(message = '') {
    stop();
    set(undefined);
    warn(message);
  }
  function finish() {
    const t = run?.finish();
    if (!t) return cancel('Release all keys and try a shorter passage.');
    cancel();
    review(t);
  }
  const pause = useEffectEvent(cancel);
  const play = useEffectEvent((input: KeyInput) => {
    const status = run?.push(input);
    if (status === 'long')
      cancel('Choose a shorter phrase. Both readings should cover the same bars.');
    if (status === 'saved') paint((x) => x + 1);
  });
  useEffect(() => {
    if (!run) return;
    const abort = () =>
      pause(
        'Recording paused. Your earlier steps are saved. Start this phrase again when ready.'
      );
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') abort();
    };
    const check = () => {
      if (run.port && midi.connectedInput?.id !== run.port)
        pause('Keyboard disconnected. Reconnect to try again.');
    };
    const off = midi.subscribeState(check);
    const unsubscribe = run.port
      ? midi.subscribe((e) => {
          if (e.type !== 'cc')
            play({ pitch: e.pitch, ts: e.ts, down: e.type === 'on', event: e });
        })
      : undefined;
    check();
    window.addEventListener('blur', abort);
    window.addEventListener('keydown', escape);
    document.addEventListener('visibilitychange', abort);
    const timer = window.setTimeout(
      () => pause('Time for a pause. Pick a passage under 90 seconds.'),
      90000
    );
    return () => {
      off();
      unsubscribe?.();
      window.removeEventListener('blur', abort);
      window.removeEventListener('keydown', escape);
      document.removeEventListener('visibilitychange', abort);
      clearTimeout(timer);
    };
  }, [run]);
  async function begin(screen: boolean) {
    warn('');
    if (!(await prepare(screen))) return;
    const id = screen ? undefined : midi.connectedInput?.id;
    if (!screen && !id) return warn('Connect a keyboard or play away from the app.');
    set(new Phrase(performance.now(), id));
  }
  const previous = p.a?.mode;
  function keep(t: Take) {
    send(
      p.a
        ? { type: 'second', take: t, flipped: Math.random() < 0.5 }
        : { type: 'first', take: t }
    );
  }
  return (
    <div className="ia-stack">
      <p>{p.map?.spot}</p>
      <blockquote>{p.other ?? p.map?.first}</blockquote>
      {run ? (
        <>
          <div role="status" className="ia-kicker">
            ● Recording · {run.port ? 'MIDI' : 'Screen sketch'}
          </div>
          {!run.port && (
            <Instrument
              preview
              onKey={(e) => {
                const status = run.push(e);
                if (status === 'long') cancel('Pick a shorter phrase.');
                else paint((x) => x + 1);
              }}
              range={[48, 84]}
              showBindings
            />
          )}
          <small>
            {run.hand.held.size
              ? 'Release the keys to finish.'
              : run.ready
                ? 'Finish when the phrase feels complete.'
                : 'Play at least two notes. No click or note prompts.'}
          </small>
          <div className="ia-buttons">
            <button className="primary" disabled={!run.ready} onClick={finish}>
              Finish take
            </button>
            <button onClick={() => cancel()}>Cancel</button>
          </div>
        </>
      ) : take ? (
        <>
          <small>
            Phrase captured. Listen to both readings together after the second.
          </small>
          <div className="ia-buttons">
            <button className="primary" onClick={() => keep(take)}>
              Keep take
            </button>
            <button onClick={() => review(undefined)}>Record again</button>
          </div>
        </>
      ) : (
        <>
          <p>
            {previous === 'self'
              ? 'Play the same bars again on your piano. Listen for the difference.'
              : 'Pick just a few bars. Use the same passage and instrument for both readings.'}
          </p>
          {previous !== 'self' && (
            <>
              <div className="ia-buttons">
                {previous !== 'screen' && (
                  <button
                    disabled={busy}
                    className={port || previous === 'midi' ? 'primary' : ''}
                    onClick={() => void begin(false)}
                  >
                    {port ? 'Record MIDI' : 'Connect & record MIDI'}
                  </button>
                )}
                {previous !== 'midi' && (
                  <button
                    className={previous === 'screen' ? 'primary' : ''}
                    disabled={busy}
                    onClick={() => void begin(true)}
                  >
                    Sketch on screen
                  </button>
                )}
              </div>
              <small>
                Up to 90 seconds. Replay captures notes, timing and lengths. For tone,
                balance or pedal, listen live or use your own recorder.
              </small>
            </>
          )}
          <button
            disabled={busy}
            className={previous === 'self' || (!port && !previous) ? 'primary' : ''}
            onClick={() => keep({ mode: 'self' })}
          >
            I played it on my own piano
          </button>
          <small>
            Self-report · No recording saved
            {previous && previous !== 'self'
              ? '. Switching will mean comparing by ear without shuffled playback.'
              : ''}
          </small>
        </>
      )}
      {(issue || warning) && <p role="alert">{warning || issue}</p>}
    </div>
  );
}

export function Pair({ project: p, send }: { project: Project; send?: Send }) {
  const player = usePlayer();
  const [heard, mark] = useState([false, false]);
  const [manual, change] = useState(false);
  const [selected, pick] = useState<0 | 1>();
  const [why, write] = useState('');
  const blind = !!send && isPair(p) && !manual;
  const ready = !blind || heard.every(Boolean);
  const names = blind ? ['Reading 1', 'Reading 2'] : ['First reading', 'Other reading'];
  const indexes = blind ? order(p) : ([0, 1] as const);
  const takes = [p.a, p.b];
  const ideas = [p.map?.first, p.other];
  function listen(i: number, t: Exclude<Take, { mode: 'self' }>) {
    if (player.run?.label === names[i]) return player.halt();
    void player.hear(names[i]!, t.notes, () =>
      mark((list) => list.map((x, j) => x || j === i))
    );
  }
  return (
    <div className="ia-stack">
      {send && (
        <>
          <blockquote>{p.map?.intent}</blockquote>
          <p>
            {blind
              ? 'The order is hidden. Listen all the way through both. Which one tells your story?'
              : 'Recall the two sounds or replay your own recordings. Which came closer?'}
          </p>
        </>
      )}
      {indexes.map((index, i) => {
        const t = takes[index];
        return (
          <div key={i} className="ia-reading">
            {!blind && <span>{ideas[index]}</span>}
            <div className="ia-buttons">
              {t && t.mode !== 'self' && (
                <button disabled={player.busy} onClick={() => listen(i, t)}>
                  {player.run?.label === names[i]
                    ? 'Stop'
                    : heard[i]
                      ? '✓ Replay'
                      : '▶ Play'}{' '}
                  {names[i]}
                </button>
              )}
              {send && ready && (
                <button aria-pressed={selected === index} onClick={() => pick(index)}>
                  Choose {names[i]!.toLowerCase()}
                </button>
              )}
              {!send && p.choice?.pick === index && <small>Your choice</small>}
            </div>
          </div>
        );
      })}
      {player.issue && <p role="alert">{player.issue}</p>}
      {send && (
        <>
          {blind && !ready && (
            <details>
              <summary>Can’t hear playback?</summary>
              <button
                onClick={() => {
                  player.halt();
                  change(true);
                }}
              >
                Compare from memory instead
              </button>
            </details>
          )}
          {selected !== undefined && (
            <>
              <label>
                What did you hear that convinced you?
                <textarea
                  rows={2}
                  maxLength={360}
                  value={why}
                  onChange={(e) => write(e.target.value)}
                />
              </label>
              <button
                className="primary"
                disabled={!valid(why)}
                onClick={() =>
                  send({
                    type: 'listen',
                    choice: { pick: selected, why: why.trim(), shuffled: blind },
                  })
                }
              >
                Save my choice{blind ? ' & reveal' : ''}
              </button>
            </>
          )}
          <details>
            <summary>Neither reading works yet</summary>
            <p>Try a bolder difference in a shorter phrase. This replaces both takes.</p>
            <button onClick={() => send({ type: 'redo' })}>Start the pair again</button>
          </details>
        </>
      )}
    </div>
  );
}
