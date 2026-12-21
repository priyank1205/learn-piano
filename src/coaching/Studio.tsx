import { useRef } from 'react';
import Icon from '../Icon.tsx';
import type { Topic, Check } from './review.ts';
import './studio.css';

export function StudioHeader({
  title,
  back,
  parent,
  topic,
  progress,
  count,
  href,
}: {
  title: string;
  back: string;
  parent: string;
  topic: Topic;
  progress: { topic: Topic; last?: Check }[];
  count: number;
  href: (id: string) => string;
}) {
  const list = useRef<HTMLDetailsElement>(null);
  return (
    <>
      <div className="coach-line">
        <a className="text-link" href={back}>
          <Icon name="previous" size={15} />
          {parent}
        </a>
        <span>
          {count} of {progress.length} felt clear{' '}
          <progress value={count} max={progress.length} aria-label="Positive reviews" />
        </span>
      </div>
      <div className="coach-heading">
        <h1>{title}</h1>
        <details ref={list}>
          <summary>
            {topic.group}
            <Icon name="next" size={16} />
          </summary>
          <div className="coach-options">
            {[...new Set(progress.map((p) => p.topic.group))].map((group) => (
              <div key={group}>
                <strong>{group}</strong>
                {progress
                  .filter((p) => p.topic.group === group)
                  .map(({ topic: t, last }) => (
                    <a
                      href={href(t.id)}
                      aria-current={topic.id === t.id ? 'step' : undefined}
                      key={t.id}
                      onClick={() => {
                        if (list.current) list.current.open = false;
                      }}
                    >
                      {t.title}
                      {last &&
                        (last.clear ? (
                          <Icon name="check" size={16} />
                        ) : (
                          <small>Revisit</small>
                        ))}
                    </a>
                  ))}
              </div>
            ))}
          </div>
        </details>
      </div>
    </>
  );
}
export function Steps({
  labels,
  index,
  back,
}: {
  labels: string[];
  index: number;
  back?: (i: number) => void;
}) {
  return (
    <div className="coach-steps" aria-label="Practice steps">
      {labels.map((name, i) => (
        <button
          key={name}
          type="button"
          disabled={!back || i >= index}
          onClick={() => back?.(i)}
          aria-current={i === index ? 'step' : undefined}
        >
          {i < index ? <Icon name="check" size={15} /> : <span>{i + 1}</span>}
          {name}
        </button>
      ))}
    </div>
  );
}

export function History<T extends Check>({
  history,
  detail,
  action,
}: {
  history: T[];
  detail: (row: T) => string;
  action?: (row: T) => React.ReactNode;
}) {
  if (!history.length) return null;
  return (
    <details className="coach-info">
      <summary>My reflections · {history.length}</summary>
      {history.map((row) => (
        <article key={row.ts}>
          <small>
            {new Date(row.ts).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })}{' '}
            ·{' '}
            {row.source === 'self'
              ? 'My check'
              : row.source === 'teacher'
                ? 'Teacher'
                : 'Listener'}{' '}
            · {row.clear ? 'Clear' : 'Revisit'}
          </small>
          <p>{detail(row)}</p>
          {row.note && <q>{row.note}</q>}
          {action?.(row)}
        </article>
      ))}
    </details>
  );
}

export function Reflection({
  note,
  edit,
  source,
  select,
  placeholder,
  listener = false,
}: {
  note: string;
  edit: (text: string) => void;
  source: Check['source'];
  select: (s: Check['source']) => void;
  placeholder: string;
  listener?: boolean;
}) {
  return (
    <div className="coach-reflect">
      <select
        aria-label="Feedback from"
        value={source}
        onChange={(e) => select(e.target.value as Check['source'])}
      >
        <option value="self">My check</option>
        <option value="teacher">Teacher</option>
        {listener && <option value="listener">Listener</option>}
      </select>
      <input
        aria-label="Optional observation"
        maxLength={240}
        placeholder={placeholder}
        value={note}
        onChange={(e) => edit(e.target.value)}
      />
    </div>
  );
}
