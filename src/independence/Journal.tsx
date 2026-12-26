import { download } from '../artistry/notes.ts';
import { useProgressStore } from '../store/index.ts';
import { observations, patterns, notebook } from './notebook.ts';
import { journalUrl, selfLed, type Project } from './plan.ts';

export function Journal({ p }: { p: Project }) {
  const { sessions } = useProgressStore();
  const source = p.source;
  const takes =
    source.kind === 'work'
      ? sessions
          .flatMap((row) => [
            ...(row.song?.recordings ?? []),
            ...(row.studies ?? []).flatMap((s) => (s.performance ? [s.performance] : [])),
          ])
          .filter(
            (t) =>
              t.source === 'midi' &&
              t.selection.full &&
              t.selection.song === source.id &&
              t.ts >= p.started &&
              t.ts <= (p.close?.ts ?? Infinity) &&
              t.take.notes.length
          )
      : [];
  return (
    <div className="ia-stack">
      <div className="ia-buttons">
        <button onClick={() => download(notebook(p), 'rehearsal-' + p.started + '.txt')}>
          Download my notes
        </button>
        <small>Text only · Keep a copy at the piano</small>
      </div>
      {takes.length > 0 && (
        <details className="ia-drawer">
          <summary>MIDI recordings of this piece · {takes.length}</summary>
          <small>
            From your portfolio during this project. The app can’t tell which performance
            a recording belongs to.
          </small>
          {takes.toReversed().map((t) => (
            <div key={t.id}>
              <a href={'#/portfolio?take=' + encodeURIComponent(t.id)}>
                {new Date(t.ts).toLocaleString()} · Bars {t.selection.from}–
                {t.selection.to} →
              </a>
            </div>
          ))}
        </details>
      )}
      {observations(p)
        .toReversed()
        .map((r, i) => (
          <article className="ci-observation" key={i}>
            <small>
              {new Date(r.ts).toLocaleDateString()} · {r.title}
            </small>
            <strong>{r.detail}</strong>
            {r.note && <p>{r.note}</p>}
            {r.cue && <p className="ci-cue">{r.cue}</p>}
          </article>
        ))}
    </div>
  );
}

export function Library({ history }: { history: Project[] }) {
  if (!history.length) return null;
  const repeated = patterns(history).filter((x) => x.count > 1);
  return (
    <>
      {repeated.length > 0 && (
        <details className="ia-drawer">
          <summary>Patterns across pieces · {repeated.length}</summary>
          <p>
            From the weak spots you identified. Test each idea again before trusting it in
            a new piece.
          </p>
          {repeated.map((x) => (
            <div className="ia-reading" key={x.label}>
              <strong>
                {x.label} · {x.count} pieces
              </strong>
              {x.last && (
                <>
                  <small>Held on a later day · {x.last.title}</small>
                  <p>{x.last.change}</p>
                </>
              )}
            </div>
          ))}
        </details>
      )}
      <details className="ia-drawer">
        <summary>Rehearsal journal · {history.length}</summary>
        {history.map((p) => (
          <a className="ia-row ia-entry" key={p.started} href={journalUrl(p.started)}>
            <strong>{p.source.title} →</strong>
            <small>
              {p.close!.performed ? 'Audience' : 'Private mock'} ·{' '}
              {selfLed(p) ? 'Self-directed' : 'With support'}
            </small>
          </a>
        ))}
      </details>
    </>
  );
}
