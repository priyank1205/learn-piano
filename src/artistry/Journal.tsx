import { useState } from 'react';
import { download } from './notes.ts';
import { assisted, colours, keep, path, type Project } from './plan.ts';
import { Pair } from './Takes.tsx';

const date = (ts: number) =>
  new Date(ts).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
function journal(list: Project[]) {
  const text = list
    .map((p) =>
      [
        p.source.title + ' · ' + date(p.updated),
        p.bars ? 'Bars · ' + p.bars.join('–') : '',
        'My intention · ' + p.map?.intent,
        'Clue in the score · ' + p.map?.spot,
        'First idea · ' + p.map?.first,
        'Alternative · ' + p.other,
        'I chose · ' + keep(p),
        'What I heard · ' + p.choice?.why,
        'My rehearsal · ' + p.rehearsal,
        p.landmark ? 'Restart · ' + p.landmark : '',
        ...[...(p.returns ?? [])]
          .reverse()
          .flatMap((r) => [
            date(r.ts) + ' · ' + r.recall,
            r.listener ? 'My listener heard · ' + r.listener : '',
            'Next time · ' + r.change,
          ]),
      ]
        .filter(Boolean)
        .join('\n')
    )
    .join('\n\n');
  download(text, 'My piano journal.txt');
}
function Entry({ project: p }: { project: Project }) {
  const [opened, open] = useState(false);
  const result = p.returns?.[0];
  return (
    <details className="ia-entry" onToggle={(e) => open(e.currentTarget.open)}>
      <summary>
        {p.source.title} · {date(p.updated)}
      </summary>
      <div className="ia-stack">
        <small>
          {path[p.stage]?.name} · {p.map?.colour} ·{' '}
          {p.choice?.shuffled ? 'Hidden-order comparison' : 'Self-review'}
        </small>
        <p>
          {p.bars && 'Bars ' + p.bars.join('–') + ' · '}
          {p.map?.spot}
        </p>
        <blockquote>{p.map?.intent}</blockquote>
        {opened && <Pair project={p} />}
        <p>{p.choice?.why}</p>
        <small>My rehearsal</small>
        <p>{p.rehearsal}</p>
        {p.landmark && <p>Restart · {p.landmark}</p>}
        {p.returns?.map((r) => (
          <div key={r.ts}>
            <small>
              {date(r.ts)} ·{' '}
              {r === result
                ? assisted(p)
                  ? 'Supported study'
                  : 'Independent run'
                : 'Another try'}
            </small>
            <p>{r.recall}</p>
            {r.listener && <p>Listener · {r.listener}</p>}
            <p>Next · {r.change}</p>
          </div>
        ))}
      </div>
    </details>
  );
}
export function Journal({ history }: { history: Project[] }) {
  if (!history.length) return null;
  const patterns = colours
    .map((c) => ({ c, n: history.filter((p) => p.map?.colour === c).length }))
    .filter((x) => x.n)
    .sort((a, b) => b.n - a.n);
  const latest = history[0]!;
  return (
    <details className="ia-drawer">
      <summary>My voice journal · {history.length}</summary>
      <div className="ia-stack">
        <p>Decisions you explored</p>
        <div className="ia-buttons">
          {patterns.map(({ c, n }) => (
            <span className="ia-tag" key={c}>
              {c} · {n}
            </span>
          ))}
        </div>
        {patterns[0] && patterns[0].n > 1 && (
          <p>
            You’ve returned to {patterns[0].c.toLowerCase()} {patterns[0].n} times. What
            would change if you left it alone for a piece?
          </p>
        )}
        <small>From your last independent run</small>
        <blockquote>{latest.returns?.[0]?.change}</blockquote>
        {history.map((p) => (
          <Entry project={p} key={p.started} />
        ))}
        <button onClick={() => journal(history)}>Download journal as text</button>
        <small>
          These are your reflections. Listener comments are entered by you. Saved takes
          stay on this device.
        </small>
      </div>
    </details>
  );
}
