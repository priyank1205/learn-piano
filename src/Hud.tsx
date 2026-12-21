/**
 * The chord HUD. CLAUDE.md's second V1 drill, and the one that never asks for
 * anything.
 *
 * Everything else in this app is a transaction: it prompts, you answer, it
 * grades, it schedules. This is the opposite and session-generator.md section 8
 * is explicit about why - "his existing habit becomes the scheduler's
 * reconnaissance; the app earns value from him **before** demanding anything".
 * So there is no prompt, no score, no correct and no wrong on this screen, and
 * adding any of them would turn the one part of the app that costs the user
 * nothing into another thing to be judged by.
 *
 * What it does show is what it heard: the chord under the hands, named; how long
 * the hand took to get there; and which items that told it something about. The
 * last panel is the honest disclosure - the app is learning from this playing,
 * and it says exactly what it learned.
 *
 * Two rules the screen keeps, both from architecture.md section 2:
 *
 *  - **`Chord.detect` names, and never decides.** The names on screen are
 *    tonal's ranked candidates, which are heuristic, and the item a chord is
 *    attributed to comes from `buildExpected` instead. Nothing detection says
 *    reaches the store.
 *  - **Spelling is an app choice, not an observation.** MIDI carries pitch
 *    numbers, and the same three keys are `Cm/Eb` or `Cm/D#` depending only on
 *    what the namer was told to call them. Hence the toggle.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { midi, useMidiState } from './midi.ts';
import { detectChordNames, noteNameOf } from './theory.ts';
import { store } from './store/index.ts';
import { ChordWatcher, Harvest, HARVEST_MIN_OBSERVATIONS } from './hud/index.ts';
import type { ChordChange, HarvestRow } from './hud/index.ts';
import { attributableShapes } from './hud/index.ts';
import { latencyBand, latencyBandLabel } from './grade/index.ts';
import ConnectButton from './ConnectButton.tsx';
import Piano from './Piano.tsx';

const ms = (v: number) => `${Math.round(v)}ms`;

/** How many chord changes stay on screen. Enough to see a chart go by. */
const LOG_LENGTH = 24;

interface LoggedChange {
  key: number;
  names: string[];
  notes: string;
  itemLabel: string | null;
  changeLatencyMs: number | null;
  harvested: boolean;
}

/**
 * The whole HUD loop: fold the MIDI stream into chords, and hand the slow ones
 * to the harvest.
 *
 * The settle deadline is polled on animation frames rather than by a timer, like
 * every other wait in this app: `setInterval` is banned for anything musical
 * (CLAUDE.md) and Chrome throttles timers to one a second in a background tab,
 * which would turn a 300ms settle into a one-second one. Nothing measured comes
 * from the frame clock - a chord's times are its own note timestamps - so a late
 * frame delays a name appearing and cannot move a number.
 */
function useChordHud(sharps: boolean, harvesting: boolean) {
  const watcher = useRef(new ChordWatcher());
  const harvest = useRef(new Harvest());
  const counter = useRef(0);
  const [log, setLog] = useState<LoggedChange[]>([]);
  const [rows, setRows] = useState<HarvestRow[]>([]);
  const [nudges, setNudges] = useState(0);

  // Read through a ref so the animation frame loop is not restarted, and the
  // watcher not rebuilt, every time one of these changes.
  const options = useRef({ sharps, harvesting });
  options.current = { sharps, harvesting };

  useEffect(() => {
    const w = watcher.current;
    const unsubscribe = midi.subscribe((event) => w.handle(event));
    const disconnect = midi.onDisconnect(() => w.reset());

    const record = (change: ChordChange) => {
      const { sharps: useSharps, harvesting: harvestOn } = options.current;
      const item = change.item;
      let harvested = false;

      // section 8: only a change latency we could actually see, only when the
      // chord is an item we know, and only when the user has the harvest on.
      if (harvestOn && item && change.changeLatencyMs !== null) {
        const nudge = harvest.current.observe(
          item.itemId,
          item.label,
          change.changeLatencyMs
        );
        setRows(harvest.current.rows());
        if (nudge) {
          harvested = true;
          setNudges((n) => n + 1);
          void store.harvestLatency(nudge.itemId, nudge.medianMs);
        }
      }

      counter.current += 1;
      setLog((previous) =>
        [
          {
            key: counter.current,
            names: detectChordNames(change.chord.pitches, { sharps: useSharps }),
            notes: change.chord.pitches
              .map((p) => noteNameOf(p, { sharps: useSharps }))
              .join(' '),
            itemLabel: item?.label ?? null,
            changeLatencyMs: change.changeLatencyMs,
            harvested,
          },
          ...previous,
        ].slice(0, LOG_LENGTH)
      );
    };

    let frame = requestAnimationFrame(function tick(nowMs) {
      frame = requestAnimationFrame(tick);
      const change = w.poll(nowMs);
      if (change) record(change);
    });

    return () => {
      unsubscribe();
      disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  const clear = useCallback(() => {
    watcher.current.reset();
    harvest.current.reset();
    setLog([]);
    setRows([]);
    setNudges(0);
  }, []);

  return { log, rows, nudges, clear };
}

function ChangeLog({ log }: { log: readonly LoggedChange[] }) {
  return (
    <div className="panel">
      <h2>
        MIDI chord history
        <span className="h2-note">newest first</span>
      </h2>
      {log.length === 0 ? (
        <p className="note muted">
          Hold three or more keys on your MIDI keyboard to log a chord. On-screen notes
          stay out of your history.
        </p>
      ) : (
        <div className="table-scroll">
          <table className="cc-table">
            <thead>
              <tr>
                <th>chord</th>
                <th>notes</th>
                <th>change</th>
                <th>item</th>
              </tr>
            </thead>
            <tbody>
              {log.map((row) => {
                const band = latencyBand(row.changeLatencyMs);
                return (
                  <tr key={row.key}>
                    <td className="strong">{row.names[0] ?? '?'}</td>
                    <td className="mono">{row.notes}</td>
                    <td className={band ? `band-text ${band}` : 'muted'}>
                      {row.changeLatencyMs === null
                        ? 'held through'
                        : `${ms(row.changeLatencyMs)} ${latencyBandLabel(band!)}`}
                    </td>
                    <td>
                      {row.itemLabel === null ? (
                        <span className="muted">not in a deck</span>
                      ) : (
                        <>
                          {row.itemLabel}
                          {row.harvested && <span className="flag">nudged</span>}
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {log.length > 0 && (
        <p className="note muted">
          Change time runs from releasing the previous chord to completing the next one.
          Overlapping chords have no measurable gap.
        </p>
      )}
    </div>
  );
}

function HarvestPanel({
  rows,
  nudges,
  harvesting,
}: {
  rows: readonly HarvestRow[];
  nudges: number;
  harvesting: boolean;
}) {
  return (
    <div className="panel">
      <h2>
        Chord changes
        <span className="h2-note">median time</span>
      </h2>
      {rows.length === 0 ? (
        <p className="note muted">
          {harvesting
            ? `Play the same chord in ${HARVEST_MIN_OBSERVATIONS} changes to establish a baseline. Only slower changes can adjust your practice estimates.`
            : 'Timing updates are off. Your chord history is still visible here.'}
        </p>
      ) : (
        <>
          <ul className="rep-list">
            {rows.slice(0, 10).map((row) => {
              const band = latencyBand(row.medianMs);
              return (
                <li key={row.itemId}>
                  <span className="rep-item">{row.label}</span>
                  <span className="muted">{row.observations}x</span>
                  <span className={band ? `band ${band}` : 'band'}>
                    {ms(row.medianMs)}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="note muted">
            Updated {nudges} timing {nudges === 1 ? 'estimate' : 'estimates'}. Your review
            dates and daily limit stay the same.
          </p>
        </>
      )}
    </div>
  );
}

export default function HudScreen() {
  const midiState = useMidiState();

  const [sharps, setSharps] = useState(true);
  const [harvesting, setHarvesting] = useState(true);
  const { log, rows, nudges, clear } = useChordHud(sharps, harvesting);

  useEffect(() => {
    void store.load();
  }, []);

  return (
    <div className="screen hud">
      <div className="section-head">
        <h1 className="page-title">Free play</h1>
        {!midiState.connectedInput && <ConnectButton />}
      </div>
      <Piano sharps={sharps} />
      <div className="toolbar">
        <div className="segmented">
          <button
            className={sharps ? 'active' : undefined}
            aria-pressed={sharps}
            onClick={() => setSharps(true)}
          >
            ♯ Sharps
          </button>
          <button
            className={!sharps ? 'active' : undefined}
            aria-pressed={!sharps}
            onClick={() => setSharps(false)}
          >
            ♭ Flats
          </button>
        </div>
        <label>
          <input
            type="checkbox"
            checked={harvesting}
            onChange={(e) => setHarvesting(e.target.checked)}
          />
          Use MIDI change times in practice
        </label>
        <span className="grow" />
        <button onClick={clear} disabled={!log.length && !rows.length}>
          Clear history
        </button>
      </div>
      <div className="play-history">
        <ChangeLog log={log} />
        <HarvestPanel rows={rows} nudges={nudges} harvesting={harvesting} />
      </div>
      <details className="footnote">
        <summary>How chord recognition works</summary>
        <p className="note muted">
          Play any notes to see their names. Chords can have several names, depending on
          the bass and spelling. For {attributableShapes()} recognised shapes, repeated
          MIDI changes can update your estimated response time. Free play never records a
          grade or schedules a review.
        </p>
      </details>
    </div>
  );
}
