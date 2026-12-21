import { useEffect, useMemo, useState } from 'react';
import Icon from '../Icon.tsx';
import { store } from '../store/index.ts';
import { circle } from './tonality.ts';
import { cell, pretty, pc } from './music.ts';
import { arrangement, opening, recipes, validDraft, type Draft } from './studio.ts';
import { updateTheory } from './check.ts';
import { PlayBuilder } from './Apply.tsx';
import { useListen } from './useListen.ts';

export default function Writer() {
  const [draft, change] = useState(() => {
    const saved = store.settings.theory?.draft;
    return validDraft(saved) ? saved : opening;
  });
  const [practice, setPractice] = useState<'melody' | 'chords'>();
  const [finished, finish] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [practice, finished]);
  const [previous, undo] = useState<Draft>();
  const [status, flag] = useState('');
  const [bar, edit] = useState(0);
  const [beat, place] = useState(0);
  const [full, all] = useState(false);
  const [melody, mix] = useState(true);
  const p = useListen();
  const tune = useMemo(() => arrangement(draft), [draft]);
  const b = tune.bars[bar]!;
  const slot = 2 * bar + beat;
  const active = full && p.playing ? Math.floor(p.index / (melody ? 2 : 1)) : bar;
  const name = b.tune[beat];
  const current = tune.bars[active]!;
  const saving = status === 'Saving…';
  const notes = tune.bars.flatMap((c) => c.tune.flatMap((n) => (n ? [cell([n])] : [])));
  function start(part?: 'melody' | 'chords') {
    p.halt();
    setPractice(part);
    finish(false);
  }
  if (practice) {
    const single = practice === 'melody';
    const target = single ? notes : tune.bars.map((b) => cell(b.tones, b.symbol, 2));
    const task = single
      ? 'Play the melody in order, leaving out the rests.'
      : 'Play the four chords, one per bar.';
    const guide = target.map((c) => c.notes.join(' + ')).join('  →  ');
    return (
      <>
        <div className="read-top">
          <span>
            Writing room <i /> {single ? 'Melody' : 'Chords'}
          </span>
          <button onClick={() => start()}>Back to editing</button>
        </div>
        <h1>{finished ? 'You played your music' : 'Play your ' + practice}</h1>
        <p>{pretty(guide)}</p>
        {finished ? (
          <div className="th-actions">
            <button className="primary" onClick={() => start()}>
              Back to editing
            </button>
            <button onClick={() => start(practice)}>Play again</button>
            <button
              onClick={() =>
                p.playing ? p.halt() : void p.hear(tune.cells, draft.tempo)
              }
            >
              {p.playing ? 'Stop' : 'Hear both parts'}
            </button>
          </div>
        ) : (
          <PlayBuilder
            id="draft"
            l={{
              task,
              target,
              hint: 'Follow the note names above. Each number on a key tells you its octave.',
            }}
            range={single ? [55, 84] : [36, 72]}
            complete={() => finish(true)}
          />
        )}
        {p.issue && <p role="alert">{p.issue}</p>}
      </>
    );
  }
  function revise(next: Draft) {
    p.halt();
    all(false);
    undo(draft);
    change(next);
    flag('Unsaved changes');
    return arrangement(next);
  }
  async function save() {
    flag('Saving…');
    try {
      await updateTheory({ draft });
      flag('Saved on this device');
    } catch {
      flag('Couldn’t save. Try again.');
    }
  }
  function hear() {
    if (p.playing) {
      p.halt();
      return;
    }
    all(true);
    void p.hear(
      melody ? tune.cells : tune.bars.map((c) => cell(c.tones, c.roman, 4)),
      draft.tempo
    );
  }
  return (
    <>
      <div className="read-top">
        <a className="text-link" href="#/theory">
          <Icon name="previous" /> Music theory
        </a>
        <span role="status">{status}</span>
        <button disabled={saving} onClick={() => void save()}>
          Save draft
        </button>
      </div>
      <div className="read-head">
        <div>
          <small>Writing room</small>
          <h1>Make four bars</h1>
        </div>
        <button className="primary" disabled={p.busy} onClick={hear}>
          <Icon name={p.playing ? 'pause' : 'play'} />
          {p.playing ? 'Stop' : 'Play all'}
        </button>
      </div>
      <p>
        Pick a bar. Change its chord or the two melody notes. Listen again to hear what
        changed.
      </p>
      <div className="th-panel th-writer">
        <div className="th-actions">
          <label>
            Key{' '}
            <select
              disabled={saving}
              value={draft.key}
              onChange={(e) => revise({ ...draft, key: e.target.value })}
            >
              {circle.map((n) => (
                <option key={n} value={n}>
                  {pretty(n)} major
                </option>
              ))}
            </select>
          </label>
          <label>
            Speed{' '}
            <select
              disabled={saving}
              value={draft.tempo}
              onChange={(e) => revise({ ...draft, tempo: Number(e.target.value) })}
            >
              {[60, 72, 86, 100, 120].map((n) => (
                <option key={n} value={n}>
                  {n} bpm
                </option>
              ))}
            </select>
          </label>
          <button
            aria-pressed={melody}
            onClick={() => {
              p.halt();
              mix(!melody);
            }}
          >
            Melody {melody ? 'on' : 'off'}
          </button>
        </div>
        <div className="th-bars">
          {tune.bars.map((c, i) => (
            <button
              key={i}
              aria-label={'Bar ' + (i + 1) + ' ' + pretty(c.symbol)}
              aria-pressed={i === active}
              onClick={() => {
                edit(i);
                place(0);
                all(false);
                void p.hear(melody ? c.cells : [cell(c.tones, c.roman, 4)], draft.tempo);
              }}
            >
              <small>{c.roman}</small>
              <strong>{pretty(c.symbol)}</strong>
              <span>{c.tune.map((n) => (n ? pretty(pc(n)) : '·')).join('  ')}</span>
            </button>
          ))}
        </div>
        <p role="status">{current.tip}</p>
      </div>
      <div className="th-edit">
        <div>
          <h2>Bar {bar + 1} · Chord</h2>
          <div className="th-chord-picker">
            {tune.options.map((c, i) => (
              <button
                key={i}
                disabled={saving}
                aria-pressed={draft.chords[bar] === i}
                onClick={() => {
                  const next = revise({
                    ...draft,
                    chords: draft.chords.map((old, j) => (j === bar ? i : old)),
                  });
                  void p.hear([cell(next.bars[bar]!.tones, '', 1.5)], draft.tempo);
                }}
              >
                <small>{c.roman}</small>
                {pretty(c.symbol)}
              </button>
            ))}
          </div>
          <p>Chord tones · {pretty(b.tones.map(pc).join('  '))}</p>
        </div>
        <div>
          <h2>Melody</h2>
          <div className="th-actions">
            {b.tune.map((n, i) => (
              <button
                key={i}
                aria-pressed={beat === i}
                onClick={() => {
                  p.halt();
                  place(i);
                }}
              >
                Beat {1 + 2 * i} · {n ? pretty(n) : 'Rest'}
              </button>
            ))}
          </div>
          <div className="th-tones">
            {['', ...tune.melody].map((n, i) => (
              <button
                key={i}
                disabled={saving}
                aria-pressed={draft.tune[slot] === i}
                onClick={() => {
                  mix(true);
                  const next = revise({
                    ...draft,
                    tune: draft.tune.map((old, j) => (j === slot ? i : old)),
                  });
                  const notes = next.bars[bar]!.tune[beat];
                  void p.hear(
                    [cell([...b.tones, ...(notes ? [notes] : [])], '', 1.5)],
                    draft.tempo
                  );
                }}
              >
                {pretty(n) || 'Rest'}
              </button>
            ))}
          </div>
          <p>
            {!name
              ? 'A rest gives the phrase room to breathe.'
              : b.inside[beat]
                ? pretty(name) + ' is a chord tone. Try it as a landing point.'
                : pretty(name) +
                  ' is outside the chord. Try moving to a nearby chord tone next.'}
          </p>
        </div>
      </div>
      {p.issue && <p role="alert">{p.issue}</p>}
      <div className="th-actions">
        <button
          disabled={!previous || saving}
          onClick={() => {
            if (previous) revise(previous);
          }}
        >
          <Icon name="repeat" /> Undo change
        </button>
        <button disabled={!notes.length} onClick={() => start('melody')}>
          Practise melody
        </button>
        <button onClick={() => start('chords')}>Practise chords</button>
        {store.settings.theory?.draft === draft && (
          <a className="action" href="#/improv?jam&draft">
            Improvise over these chords
          </a>
        )}
      </div>
      <details className="read-tools">
        <summary>Try a chord progression</summary>
        <p>
          These keep your melody and change the four chords. Save draft updates your one
          local copy.
        </p>
        <div className="th-actions">
          {recipes.map((r) => (
            <button
              key={r.name}
              disabled={saving}
              onClick={() => revise({ ...draft, chords: r.chords })}
            >
              {r.name}
            </button>
          ))}
        </div>
      </details>
    </>
  );
}
