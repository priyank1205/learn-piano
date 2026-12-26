import { Component, Suspense, useMemo, useState, type ReactNode } from 'react';
import { compactScore } from '../keyboard/range.ts';
import { useEdition } from '../lesson/score.ts';
import { levels } from '../reading/levels.ts';
import Sheet from '../reading/Sheet.tsx';
import { piece } from '../song/catalog.ts';
import { courses, type CourseId } from '../song/course/plan.ts';
import { useProgressStore } from '../store/index.ts';
import { key, valid, type Project, type Send, type Source } from './plan.ts';
import { drawPage, sources, study, systems, work } from './scores.ts';
import '../reading/reading.css';

type Kind = Source['kind'];
export function Picker({
  whole,
  send,
  now,
}: {
  whole: boolean;
  send: Send;
  now: number;
}) {
  const { settings, sessions } = useProgressStore();
  const { next, works, seen, titles } = useMemo(
    () => sources(settings, sessions, now),
    [sessions, settings, now]
  );
  const [level, choose] = useState(next);
  const [filter, search] = useState('');
  const list = works.filter((id) => key(work(id)).includes(key(filter)));
  const [selected, select] = useState<CourseId>();
  const id = selected && list.includes(selected) ? selected : list[0];
  const [kind, set] = useState<Kind>(whole ? (works.length ? 'work' : 'paper') : 'page');
  const [title, write] = useState('');
  const [miss, warn] = useState(false);
  const used = kind === 'paper' && titles.has(key(title));
  function begin() {
    const source: Source | undefined =
      kind === 'page'
        ? drawPage(level, seen)
        : kind === 'paper'
          ? { kind, title: title.trim() }
          : id
            ? { kind, id, title: work(id) }
            : undefined;
    if (source) send({ type: 'start', source });
    else warn(true);
  }
  const tabs: [Kind, string][] = [
    ['page', 'Short study'],
    ['work', 'Library'],
    ['paper', 'My own score'],
  ];
  return (
    <div className="ia-stack">
      <div className="ia-tabs" role="group" aria-label="Source of music">
        {tabs
          .filter(([k]) => !whole || k !== 'page')
          .map(([k, name]) => (
            <button
              key={k}
              aria-pressed={kind === k}
              onClick={() => {
                set(k);
                warn(false);
              }}
            >
              {name}
            </button>
          ))}
      </div>
      {kind === 'page' ? (
        <>
          <label>
            Reading level
            <select
              value={level}
              onChange={(e) => {
                choose(+e.target.value);
                warn(false);
              }}
            >
              {levels.map((l, i) => (
                <option key={l.id} value={i}>
                  {i + 1}. {l.title} · {l.bars} bars{i === next ? ' (your level)' : ''}
                </option>
              ))}
            </select>
          </label>
          <small>
            A fresh page without finger numbers or playback. Pick an easier level if you
            need space to listen.
          </small>
          {miss && (
            <p role="alert">
              You’ve seen the pages I could find here. Choose a different level or bring
              your own score.
            </p>
          )}
        </>
      ) : kind === 'work' ? (
        <>
          <input
            type="search"
            aria-label="Find music"
            placeholder="Search by composer or title"
            value={filter}
            onChange={(e) => search(e.target.value)}
          />
          {id ? (
            <label>
              Choose a piece you’ve never studied
              <select value={id} onChange={(e) => select(e.target.value as CourseId)}>
                {list.map((x) => (
                  <option key={x} value={x}>
                    {piece(x).level} · {work(x)}
                  </option>
                ))}
              </select>
              <small>
                {courses[id].bars} bars · Study copy. Check your edition for markings.
              </small>
            </label>
          ) : (
            <p>No match among unused scores. Try another title or your own copy.</p>
          )}
        </>
      ) : (
        <>
          <label>
            Composer and title
            <input
              maxLength={140}
              value={title}
              onChange={(e) => write(e.target.value)}
              placeholder="Include the movement or catalogue number"
            />
          </label>
          {used ? (
            <p role="alert">
              This title is already in your practice history. Choose a new piece.
            </p>
          ) : (
            <small>
              Use a printed score or your own PDF.{' '}
              {whole
                ? 'Choose a whole piece or movement.'
                : 'One short complete piece is enough.'}{' '}
              Only the title and your work here are saved.
            </small>
          )}
        </>
      )}
      <button
        className="primary"
        disabled={used || (kind === 'paper' && !valid(title)) || (kind === 'work' && !id)}
        onClick={begin}
      >
        {kind === 'page' ? 'Open a fresh page' : 'This is new to me · Start'}
      </button>
    </div>
  );
}

class Boundary extends Component<{ children: ReactNode }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? (
      <p role="alert">
        Couldn’t open the score. Check your connection and reload, or use your printed
        copy. Your project is safe.
      </p>
    ) : (
      this.props.children
    );
  }
}

function Focus({
  first,
  last,
  send,
  bars,
}: {
  first: number;
  last: number;
  send: Send;
  bars?: Project['bars'];
}) {
  const [from, setFrom] = useState(bars?.[0] ?? first);
  const [to, setTo] = useState(bars?.[1] ?? Math.min(last, first + 3));
  const options = Array.from({ length: last - first + 1 }, (_, i) => (
    <option key={i} value={first + i}>
      {first + i || 'Pickup'}
    </option>
  ));
  return (
    <details>
      <summary>Focus on a passage · Optional</summary>
      <div className="ia-buttons">
        <label>
          From bar
          <select
            value={from}
            onChange={(e) => {
              const start = +e.target.value;
              setFrom(start);
              setTo(Math.min(last, start + to - from));
            }}
          >
            {options}
          </select>
        </label>
        <label>
          To bar
          <select value={to} onChange={(e) => setTo(+e.target.value)}>
            {options.slice(from - first)}
          </select>
        </label>
        <button onClick={() => send({ type: 'focus', bars: [from, to] })}>
          Use these bars
        </button>
        {bars && <button onClick={() => send({ type: 'focus' })}>Clear focus</button>}
      </div>
      <small>
        Both takes will use this passage. The whole score returns for rehearsal.
      </small>
    </details>
  );
}
function Music({
  id,
  bars,
  send,
}: {
  id: CourseId;
  bars?: Project['bars'];
  send?: Send;
}) {
  const compact = compactScore(useProgressStore().settings);
  const score = useEdition(id, compact);
  const parts = useMemo(() => systems(id, score, bars), [id, score, bars]);
  return (
    <>
      {send && (
        <Focus
          key={bars?.join('-') ?? 'full'}
          first={score.first}
          last={score.first + score.bars - 1}
          bars={bars}
          send={send}
        />
      )}
      <div className="ia-paper" key={'sheet-' + (bars?.join('-') ?? 'full')}>
        {compact && score.moved.length > 0 && (
          <small>61-key edition · Some notes have moved by an octave.</small>
        )}
        {parts.map((part) => (
          <Sheet key={part.page.first} score={part} bar={0} whole />
        ))}
      </div>
    </>
  );
}
function Page({ source }: { source: Extract<Source, { kind: 'page' }> }) {
  const score = useMemo(() => study(source), [source]);
  return score ? (
    <Sheet score={score} bar={0} whole />
  ) : (
    <p role="alert">
      This page has changed. Use your printed copy or set this project aside.
    </p>
  );
}
export function Score({
  source,
  bars,
  send,
}: {
  source: Source;
  bars?: Project['bars'];
  send?: Send;
}) {
  if (source.kind === 'paper') return null;
  return (
    <Boundary>
      <Suspense fallback={<p role="status">Setting the music on the stand…</p>}>
        <div className="ia-score">
          <div className="ia-row">
            <strong>
              {source.title}
              {bars && ' · Bars ' + (bars[0] || 'pickup') + '–' + bars[1]}
            </strong>
            <button onClick={() => window.print()}>
              {bars ? 'Print passage' : 'Print score'}
            </button>
          </div>
          {source.kind === 'page' ? (
            <div className="ia-paper">
              <Page source={source} />
            </div>
          ) : (
            <Music id={source.id} bars={bars} send={send} />
          )}
        </div>
      </Suspense>
    </Boundary>
  );
}
