import { useState } from 'react';
import { store } from '../store/index.ts';
import { sessionUrl } from '../live/path.ts';
import { type Plan } from './plan.ts';
import { weakness } from './rubric.ts';

export default function Focus({ q }: { q: Plan }) {
  const [i, step] = useState(0);
  const [note, remember] = useState('');
  const [busy, wait] = useState(false);
  const [error, warn] = useState('');
  const r = q.rejection;
  if (!r)
    return (
      <p>
        There’s no outstanding specialist concern for this performance. Return to the
        readiness check for your next step.
      </p>
    );
  const tip = q.tip;
  const prompts = [
    [
      'Find the exact spot',
      r.advice + ' Find the shortest passage where you can hear the difference.',
    ],
    [
      tip?.action ?? 'Try the suggestion',
      tip?.drill ??
        'Try one change in isolation. Compare the result with your original sound. Ask your reviewer whether the change came through.',
    ],
    [
      'Put it back in context',
      'Begin a phrase earlier and play through the next arrival. Keep the strength your reviewer noticed. What changed?',
    ],
  ];
  async function save() {
    if (!note.trim() || !r || busy || q.wait) return;
    wait(true);
    const state = store.settings.concert;
    try {
      await store.writeSettings({
        concert: {
          ...state,
          repairs: [
            { key: r.key, review: r.ts, ts: Date.now(), note: note.trim() },
            ...(state?.repairs ?? []),
          ],
        },
      });
      window.location.hash = q.base;
    } catch {
      warn('Couldn’t save this note. Try again.');
      wait(false);
    }
  }
  const lesson = weakness(r) === 'presence' ? sessionUrl(r.key, 'blank') : tip?.link;
  return (
    <section className="mu-panel ct-form">
      <span className="mu-label">
        {q.wait ? 'Preview for another day' : 'Targeted practice'} · {i + 1} of 3
      </span>
      <small>
        {q.p.title} · {r.place}
      </small>
      <h2>{prompts[i]![0]}</h2>
      <p>{prompts[i]![1]}</p>
      <blockquote>Keep this · {r.strength}</blockquote>
      {i === 2 &&
        (q.wait ? (
          <p>
            Leave the playing for another day. You can return to this exercise from your
            check.
          </p>
        ) : (
          <>
            <label>
              One thing to take into the next run
              <textarea
                rows={2}
                maxLength={240}
                value={note}
                onChange={(e) => remember(e.target.value)}
              />
            </label>
            <small>
              Saving a practice note keeps the concern open until new performances
              demonstrate the change.
            </small>
          </>
        ))}
      <div className="mu-row">
        {i > 0 && <button onClick={() => step(i - 1)}>Back</button>}
        {i < 2 ? (
          <button className="primary" onClick={() => step(i + 1)}>
            Next →
          </button>
        ) : q.wait ? (
          <a className="action primary" href={q.base}>
            Finish preview
          </a>
        ) : (
          <button
            disabled={!note.trim() || busy}
            className="primary"
            onClick={() => void save()}
          >
            Save practice note
          </button>
        )}
      </div>
      {lesson && !q.wait && (
        <a href={lesson} className="text-link">
          Related practice →
        </a>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
