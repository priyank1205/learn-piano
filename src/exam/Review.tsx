import { useMemo, useState } from 'react';
import Icon from '../Icon.tsx';
import type { Feedback } from '../portfolio/capture.ts';
import { archive } from '../portfolio/model.ts';
import { store, useProgressStore } from '../store/index.ts';
import { packName, reviewPack } from './pack.ts';
import {
  criteria,
  decodeAnswer,
  practiceFor,
  reviewFocus,
  shareable,
  type Answer,
  type Criterion,
  type Mark,
} from './review.ts';

const MOST = 5;
const day = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

function InPerson({ keep, saving }: { keep: (a: Answer) => void; saving: boolean }) {
  const [marks, set] = useState<Partial<Record<Criterion, Mark>>>({});
  const [text, write] = useState({ strength: '', next: '', by: '' });
  const ready = Object.keys(marks).length > 0 || !!text.next.trim();
  return (
    <form
      className="ex-rubric"
      onSubmit={(e) => {
        e.preventDefault();
        keep({
          marks,
          strength: text.strength.trim(),
          next: text.next.trim(),
          by: text.by.trim(),
        });
      }}
    >
      {criteria.map((c) => (
        <fieldset key={c.id}>
          <legend>{c.title}</legend>
          {c.levels.map((level, i) => (
            <label key={level}>
              <input
                type="radio"
                name={'mark-' + c.id}
                checked={marks[c.id] === i + 1}
                onChange={() => set({ ...marks, [c.id]: (i + 1) as Mark })}
              />
              <b>{i + 1}</b> {level}
            </label>
          ))}
        </fieldset>
      ))}
      <label>
        What already works
        <textarea
          maxLength={1000}
          value={text.strength}
          onChange={(e) => write({ ...text, strength: e.target.value })}
        />
      </label>
      <label>
        One thing to work on next
        <textarea
          maxLength={1000}
          value={text.next}
          onChange={(e) => write({ ...text, next: e.target.value })}
        />
      </label>
      <label>
        Teacher’s name, if you like
        <input
          maxLength={80}
          value={text.by}
          onChange={(e) => write({ ...text, by: e.target.value })}
        />
      </label>
      <button className="primary" disabled={!ready || saving}>
        {saving ? 'Saving…' : 'Save review'}
      </button>
    </form>
  );
}

export default function Review({ now, saved }: { now: number; saved: () => void }) {
  const s = useProgressStore();
  const reviews = (s.settings.exam?.reviews ?? []).toSorted((a, b) => b.ts - a.ts);
  const takes = useMemo(
    () => shareable(archive(s.settings, s.sessions), s.sessions, now).slice(0, 20),
    [s.settings, s.sessions, now]
  );
  const [picked, pick] = useState<string[]>();
  const chosen = picked ?? takes.slice(0, 3).map((t) => t.id);
  const [code, paste] = useState('');
  const [message, say] = useState('');
  const [saving, busy] = useState(false);
  const focus = reviewFocus(reviews, now);

  function download() {
    const at = Date.now();
    const list = takes.filter((t) => chosen.includes(t.id));
    const url = URL.createObjectURL(
      new Blob([reviewPack(list, at)], { type: 'text/html' })
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = packName(at);
    a.click();
    requestAnimationFrame(() => URL.revokeObjectURL(url));
    say('Saved to your downloads. Send the file to your teacher.');
  }
  async function keep(answer: Answer) {
    busy(true);
    const ts = Date.now();
    const id = 'review-' + ts;
    const known = archive(s.settings, s.sessions).some((e) => e.id === answer.entry);
    // Their next step also joins the notes on that take, where the daily coach
    // already looks for a teacher's request.
    const note: Feedback | undefined =
      known && answer.next
        ? {
            id,
            entry: answer.entry!,
            ts,
            source: 'teacher',
            text: answer.next,
            next: true,
          }
        : undefined;
    try {
      await store.writeSettings({
        exam: {
          ...s.settings.exam,
          reviews: [...(s.settings.exam?.reviews ?? []), { ...answer, id, ts }],
        },
        ...(note && {
          portfolio: {
            ...s.settings.portfolio,
            notes: [...(s.settings.portfolio?.notes ?? []), note],
          },
        }),
      });
      paste('');
      say('Feedback saved.');
      saved();
    } catch {
      say('Couldn’t save the feedback. Try again.');
    } finally {
      busy(false);
    }
  }
  function add() {
    const answer = decodeAnswer(code);
    if (answer) void keep(answer);
    else say('That code is incomplete. Copy all of it, starting with LP1.');
  }

  return (
    <div className="ex-review">
      <h1>Ask a teacher</h1>
      <p>
        The app can check notes and timing. It can’t hear phrasing, style or tension. Send
        a few takes to someone who can.
      </p>
      {focus && (
        <div className="read-route">
          <div>
            <small>From your last review · {day.format(focus.review.ts)}</small>
            <h2>{focus.criterion.title}</h2>
            <p>{focus.review.next || focus.criterion.levels[focus.mark - 1]}</p>
          </div>
          <a className="action primary" href={practiceFor[focus.criterion.id].href}>
            {practiceFor[focus.criterion.id].title} <Icon name="arrow" size={16} />
          </a>
        </div>
      )}
      <section className="ex-card">
        <h2>1. Send your takes</h2>
        {takes.length ? (
          <>
            <p>
              Pick up to {MOST}. They go into one web page your teacher can open anywhere.
              Nothing is uploaded and your other practice stays here.
            </p>
            <div className="ex-takes">
              {takes.map((t) => (
                <label key={t.id}>
                  <input
                    type="checkbox"
                    checked={chosen.includes(t.id)}
                    disabled={!chosen.includes(t.id) && chosen.length >= MOST}
                    onChange={(e) =>
                      pick(
                        e.target.checked
                          ? [...chosen, t.id]
                          : chosen.filter((id) => id !== t.id)
                      )
                    }
                  />
                  <span>
                    {t.title}
                    <small>
                      {t.detail} · {day.format(t.ts)}
                    </small>
                  </span>
                </label>
              ))}
            </div>
            <button className="primary" disabled={!chosen.length} onClick={download}>
              Download the review page
            </button>
          </>
        ) : (
          <>
            <p>Record a take on your keyboard first. It will appear here.</p>
            <a className="action primary" href="#/portfolio">
              Record a piece <Icon name="arrow" size={16} />
            </a>
          </>
        )}
      </section>
      <section className="ex-card">
        <h2>2. Add what they say</h2>
        <p>The page gives your teacher a short code to send back. Paste it here.</p>
        <textarea
          aria-label="Feedback code"
          placeholder="LP1."
          value={code}
          onChange={(e) => paste(e.target.value)}
        />
        <button disabled={!code.trim() || saving} onClick={add}>
          Add feedback
        </button>
        <p role="status">{message}</p>
        <details className="read-tools">
          <summary>Fill it in together at the piano</summary>
          <InPerson key={reviews.length} keep={(a) => void keep(a)} saving={saving} />
        </details>
      </section>
      {reviews.length > 0 && (
        <section className="ex-card">
          <h2>Reviews</h2>
          {reviews.map((r) => (
            <article key={r.id}>
              <small>
                {day.format(r.ts)}
                {r.by && ' · ' + r.by}
              </small>
              <dl>
                {criteria.flatMap((c) =>
                  r.marks[c.id]
                    ? [
                        <div key={c.id}>
                          <dt>{c.title}</dt>
                          <dd>{c.levels[r.marks[c.id]! - 1]}</dd>
                        </div>,
                      ]
                    : []
                )}
              </dl>
              {r.strength && <p>Works well · {r.strength}</p>}
              {r.next && <p>Next · {r.next}</p>}
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
