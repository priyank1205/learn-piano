import { Suspense, useEffect, useState } from 'react';
import { session } from '../audio/index.ts';
import { midi, useMidiState } from '../midi.ts';
import { store, useProgressStore } from '../store/index.ts';
import { isPiece, nameOf } from '../lesson/open.ts';
import { courses, type CourseId } from '../song/course/plan.ts';
import type { PieceId } from '../lesson/plan.ts';
import type { Settings } from '../store/types.ts';
import { limits, otherPiano, rangeUrl, sizeOf, switchPiano, type Size } from './range.ts';
import { probe, type Probe } from './play.ts';
import ChangedBars from './ChangedBars.tsx';
import './bridge.css';

export type Save = (patch: Partial<Settings>) => Promise<boolean>;

function MidiSetup({ size, port, save }: { size: Size; port: string; save: Save }) {
  const [state, listen] = useState<Probe>();
  const { connectedInput: device } = useMidiState();
  const running = !!state;
  useEffect(() => {
    if (!running) return;
    const off = midi.subscribe((e) => listen((old) => old && probe(old, e, size, port)));
    const disconnect = midi.onDisconnect(() => listen(undefined));
    return () => {
      off();
      disconnect();
    };
  }, [running, size, port]);
  if (!state)
    return <button onClick={() => listen({ ends: 0 })}>Check keys, touch & pedal</button>;
  const ready = state.ends === 2;
  return (
    <div className="bridge-stack">
      <strong aria-live="polite">
        {state.issue ||
          (ready
            ? 'Range confirmed. Try middle C softly, then firmly.'
            : state.ends === 0
              ? 'Play the lowest key on the left.'
              : 'Now play the highest key on the right.')}
      </strong>
      {ready && (
        <>
          <p>
            Press and release sustain if you have a pedal. You can save with either test
            open.
          </p>
          <p aria-live="polite">
            Touch · {state.touch ? 'varied velocity heard' : 'unconfirmed'} &nbsp; Pedal ·{' '}
            {state.pedal ? 'down and up heard' : 'unconfirmed'}
          </p>
          <button
            className="primary"
            onClick={async () => {
              const patch = switchPiano(store.settings, size, {
                port,
                name: device?.name,
                verified: true,
                touch: state.touch,
                pedal: state.pedal,
              });
              if (await save(patch)) listen(undefined);
            }}
          >
            Save MIDI check
          </button>
        </>
      )}
      <button onClick={() => listen(undefined)}>Cancel check</button>
    </div>
  );
}

function Setup({ save, size }: { save: Save; size: Size }) {
  const { settings: s } = useProgressStore();
  const profile = s.piano?.profiles[size];
  const device = useMidiState().connectedInput;
  const found = otherPiano(s, device?.id);
  const mismatch = found || (device && profile?.port && device.id !== profile.port);
  const [attempt, connect] = useState(false);
  const compact = !!s.piano?.compact;
  const more = size === 88;
  const [low, high] = limits[size];
  const other = more ? 61 : 88;
  return (
    <section className="bridge-panel bridge-hero">
      <div className="bridge-meta">Current piano · {size} keys</div>
      <h2>{more ? 'The full piano' : 'Your 61-key keyboard'}</h2>
      <div className="bridge-keys" aria-hidden="true">
        {Array.from({ length: 88 }, (_, i) => i + 21).map((k) => (
          <i
            key={k}
            className={[1, 3, 6, 8, 10].includes(k % 12) ? 'black' : ''}
            data-off={k < low || k > high}
            data-new={k < 36 || k > 96}
            data-c={k === 60}
          />
        ))}
      </div>
      <div className="bridge-axis" data-short={!more}>
        <span>{more ? 'A0' : 'C2'}</span>
        <strong>Middle C · C4</strong>
        <span>{more ? 'C8' : 'C7'}</span>
      </div>
      <p>
        {more
          ? '15 more keys on the left and 12 on the right. Find middle C just left of two black keys.'
          : 'Move to a larger piano whenever you’re ready. You can switch back at any time.'}
      </p>
      <p>
        Your lessons, grades and recordings stay with you. Each size keeps its own timing
        check.
      </p>
      {found && (
        <strong role="status">
          Your {found}-key piano is connected. Switch to match it.
        </strong>
      )}
      <div className="bridge-actions">
        <button
          className={!found && more ? '' : 'primary'}
          onClick={() => void save(switchPiano(store.settings, other))}
        >
          Switch to {other} keys
        </button>
        <a className="text-link" href="#/check">
          {s.keyboard && !mismatch ? 'Recheck timing' : 'Check MIDI timing'} →
        </a>
      </div>
      {more && (
        <label>
          <input
            type="checkbox"
            checked={compact}
            onChange={() =>
              void save({ piano: { ...switchPiano(s, size).piano!, compact: !compact } })
            }
          />{' '}
          Keep using 61-key practice copies
        </label>
      )}
      {more && (
        <details>
          <summary>First minute on 88 keys</summary>
          <div className="bridge-stack">
            <p>
              Start with a phrase you know. Play it once softly, then with a fuller sound.
              Listen for the quietest note you can repeat evenly.
            </p>
            <p>
              Locate the new bass note before you play the phrase. Try the landing in
              silence, then play it slowly without pedal. Add pedal last.
            </p>
          </div>
        </details>
      )}
      <details>
        <summary>
          MIDI setup · {profile?.verified && !mismatch ? 'Range checked' : 'Optional'}
        </summary>
        <div className="bridge-stack">
          {mismatch ? (
            <p>
              Different input connected. The saved timing offset is paused. Check this
              piano before playing.
            </p>
          ) : profile?.verified ? (
            <p>
              {profile.name} · {size} keys confirmed · Touch{' '}
              {profile.touch ? 'detected' : 'unconfirmed'} · Sustain{' '}
              {profile.pedal ? 'detected' : 'unconfirmed'}
            </p>
          ) : null}
          {device ? (
            <MidiSetup key={size + device.id} size={size} port={device.id} save={save} />
          ) : (
            <>
              <p>
                {attempt
                  ? 'No MIDI input yet. Check your cable and browser permission.'
                  : 'Playing acoustically? Skip this. You can check each bar by ear.'}
              </p>
              <button
                onClick={async () => {
                  await session.start();
                  connect(true);
                }}
              >
                Connect MIDI
              </button>
            </>
          )}
        </div>
      </details>
    </section>
  );
}

export default function PianoBridge({ query }: { query: URLSearchParams }) {
  const s = useProgressStore();
  const [error, fail] = useState('');
  const [message, announce] = useState('');
  const requested = query.get('piece');
  const id =
    [
      requested,
      s.settings.transfer?.active,
      s.sessions.at(-1)?.studies?.at(-1)?.piece?.id,
      s.settings.songGoal,
    ].find((x): x is PieceId => typeof x === 'string' && isPiece(x)) ?? 'fur-elise';
  const size = sizeOf(s.settings);
  const focus = isPiece(requested);
  const recent = [
    ...new Set(
      [
        s.settings.transfer?.active,
        s.settings.songGoal,
        ...s.sessions
          .slice(-30)
          .reverse()
          .flatMap((row) => row.studies?.map((a) => a.piece?.id) ?? []),
        ...s.pieces.map((p) => p.id),
      ].filter((key): key is PieceId => !!key && isPiece(key) && !key.startsWith('own-'))
    ),
  ].slice(0, 8);
  const ids = (Object.keys(courses) as CourseId[])
    .filter((key) => !recent.includes(key))
    .sort((a, b) =>
      nameOf(a).title.localeCompare(nameOf(b).title, undefined, { numeric: true })
    );
  const save: Save = async (patch) => {
    fail('');
    announce('');
    try {
      await store.writeSettings(patch);
      announce(
        patch.piano
          ? size !== patch.piano.size
            ? patch.piano.size + ' keys selected. Progress kept.'
            : 'Piano settings saved.'
          : 'Saved.'
      );
      return true;
    } catch {
      fail('Couldn’t save. Check device storage and try again.');
      return false;
    }
  };
  return (
    <div className="piano-bridge">
      {focus ? (
        <div className="bridge-actions">
          <a href={rangeUrl()} className="text-link">
            ← {size} keys · Switch piano
          </a>
        </div>
      ) : (
        <Setup size={size} save={save} />
      )}
      {error && <p role="alert">{error}</p>}
      <div className="bridge-live" role="status">
        {message}
      </div>
      <section className="bridge-panel">
        <div className="bridge-meta">Only the bars that change</div>
        <label className="bridge-piece">
          Piece
          <select
            value={id}
            onChange={(e) => {
              location.hash = rangeUrl(e.target.value as PieceId);
            }}
          >
            {s.pieces.some((p) => p.id.startsWith('own-')) && (
              <optgroup label="My scores">
                {s.pieces
                  .filter((p) => p.id.startsWith('own-'))
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
              </optgroup>
            )}
            {!!recent.length && (
              <optgroup label="My pieces">
                {recent.map((key) => (
                  <option key={key} value={key}>
                    {nameOf(key).title}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="Library">
              {ids.map((key) => (
                <option key={key} value={key}>
                  {nameOf(key).title}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        {requested && !focus && (
          <p>This score is no longer in your library. Choose another piece.</p>
        )}
        <Suspense fallback={<p aria-busy="true">Comparing the two scores…</p>}>
          <ChangedBars
            id={id}
            key={id}
            requested={query.has('bar') ? Number(query.get('bar')) : undefined}
            save={save}
            focus={focus}
          />
        </Suspense>
      </section>
      {!focus && (
        <details>
          <summary>Also changing computers?</summary>
          <p>
            Progress lives in this browser. Export a backup from Journey before moving to
            another browser or computer. Import it there before practising.
          </p>
          <a className="text-link" href="#/journey">
            Journey · Local data &amp; backups →
          </a>
        </details>
      )}
    </div>
  );
}
