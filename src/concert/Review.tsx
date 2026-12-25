import { useState } from 'react';
import { store } from '../store/index.ts';
import { type Entry } from '../live/plan.ts';
import { canReview, reviewFor, type Plan } from './plan.ts';
import { freshMusic } from './transfer.ts';
import {
  areas,
  complete,
  date,
  marks,
  normalized,
  roles,
  rubric,
  votes,
  type Area,
  type Mark,
  type Review,
} from './rubric.ts';

function Options<T extends string>({
  choices,
  value,
  onPick,
}: {
  choices: Record<T, string>;
  value?: T;
  onPick: (v: T) => void;
}) {
  return (
    <div className="ct-options">
      {(Object.keys(choices) as T[]).map((k) => (
        <button key={k} aria-pressed={value === k} onClick={() => onPick(k)}>
          {choices[k]}
        </button>
      ))}
    </div>
  );
}
function Returned({ base }: { base: string }) {
  return (
    <section className="mu-panel">
      <span className="mu-label">Review saved</span>
      <h2>Hand back to the pianist</h2>
      <p>Your comments are now part of their practice record on this device.</p>
      <a className="action primary" href={base}>
        See my next step →
      </a>
    </section>
  );
}
const consent =
  'Use initials or a consistent alias. Your answers will be visible to the pianist and stored locally, including in their backups.';
export function ReviewForm({ q, n }: { q: Plan; n: Entry }) {
  const [page, show] = useState(0);
  const [role, setRole] = useState<Review['role']>();
  const [by, name] = useState('');
  const [witnessed, witness] = useState(false);
  const [independent, verify] = useState(false);
  const [piano, confirm] = useState(false);
  const [advanced, classify] = useState<boolean>();
  const [ratings, set] = useState<Partial<Record<Area, Mark>>>({});
  const [vote, decide] = useState<Review['vote']>();
  const [strength, keep] = useState('');
  const [place, locate] = useState('');
  const [advice, advise] = useState('');
  const [busy, wait] = useState(false);
  const [error, warn] = useState('');
  const [saved, finish] = useState(false);
  const area = areas[page - 1];
  const total = areas.length + 2;
  function go(i: number) {
    show(i);
    window.scrollTo(0, 0);
  }
  async function save() {
    if (busy || !role || !vote || advanced === undefined) return;
    const ts = Date.now();
    const review: Review = {
      key: q.p.key,
      run: n.ts,
      ts,
      role,
      by: by.trim(),
      witnessed,
      independent,
      piano,
      advanced,
      marks: ratings as Record<Area, Mark>,
      vote,
      strength: strength.trim(),
      place: place.trim(),
      advice: advice.trim(),
    };
    const state = store.settings.concert;
    const reviews = state?.reviews ?? [];
    if (!complete(review) || !canReview(n, ts) || reviewFor(n, reviews, ts)) {
      warn('Only one complete assessment on the day of this performance can be saved.');
      return;
    }
    wait(true);
    try {
      await store.writeSettings({ concert: { ...state, reviews: [review, ...reviews] } });
      finish(true);
      window.scrollTo(0, 0);
    } catch {
      warn('Couldn’t save. Your answers are here. Try again.');
      wait(false);
    }
  }
  if (saved) return <Returned base={q.base} />;
  if (
    !busy &&
    (!canReview(n, q.now) || reviewFor(n, store.settings.concert?.reviews ?? [], q.now))
  )
    return (
      <p>
        This review is closed. Each completed run can be assessed once on the day it was
        played.
      </p>
    );
  const enabled =
    page === 0
      ? !!by.trim() && role && witnessed && independent
      : area
        ? ratings[area]
        : vote &&
          advanced !== undefined &&
          strength.trim() &&
          place.trim() &&
          advice.trim();
  return (
    <section className="mu-panel ct-form">
      <span className="mu-label">
        For the reviewer · {page + 1} of {total}
      </span>
      <progress aria-label="Review progress" max={total} value={page + 1} />
      <small>
        {q.p.title} · {date(n.ts)} ·{' '}
        {new Date(n.ts).toLocaleTimeString(undefined, {
          hour: '2-digit',
          minute: '2-digit',
        })}
      </small>
      {!page ? (
        <>
          <h2>Your independent opinion</h2>
          <p>
            Pass this screen to a specialist who heard this performance in person. Answer
            before discussing it. Earlier ratings and the pianist’s answers stay hidden
            here.
          </p>
          {q.p.order && (
            <ol>
              {q.p.order.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          )}
          <Options choices={roles} value={role} onPick={setRole} />
          <label>
            Your reviewer alias
            <input
              maxLength={40}
              autoComplete="off"
              value={by}
              onChange={(e) => name(e.target.value)}
            />
          </label>
          <small>{consent}</small>
          <label className="ls-tick">
            <input
              type="checkbox"
              checked={witnessed}
              onChange={(e) => witness(e.target.checked)}
            />
            I heard the entire work or programme in order at performance tempo, without
            coaching.
          </label>
          <label className="ls-tick">
            <input
              type="checkbox"
              checked={independent}
              onChange={(e) => verify(e.target.checked)}
            />
            I’m a separate reviewer from the player and the audience respondent. I’ll give
            my own judgement.
          </label>
          <label className="ls-tick">
            <input
              type="checkbox"
              checked={piano}
              onChange={(e) => confirm(e.target.checked)}
            />
            I heard a touch-responsive piano with a working sustain pedal.
          </label>
          <small>
            If you couldn’t assess the piano, leave the last box clear. Your feedback will
            still be useful.
          </small>
        </>
      ) : area ? (
        <div className="mu-stack" key={area} aria-live="polite">
          <h2>{rubric[area].title}</h2>
          <p>{rubric[area].listen}</p>
          <Options
            choices={marks}
            value={ratings[area]}
            onPick={(v) => set({ ...ratings, [area]: v })}
          />
        </div>
      ) : (
        <>
          <h2>Would you put this on stage?</h2>
          <p>
            Consider the intended audience, venue, repertoire and length. A convincing
            recovery can count.
          </p>
          <Options choices={votes} value={vote} onPick={decide} />
          <b>
            {q.recital
              ? 'Was this a full-length advanced programme of contrasting works, played at concert standard?'
              : 'Does this work demonstrate advanced concert-level playing?'}
          </b>
          <Options
            choices={{ yes: 'Yes', no: 'No or unsure' }}
            value={advanced === undefined ? undefined : advanced ? 'yes' : 'no'}
            onPick={(k) => classify(k === 'yes')}
          />
          <label>
            One strength to keep
            <input
              maxLength={220}
              value={strength}
              onChange={(e) => keep(e.target.value)}
            />
          </label>
          <label>
            Where should the pianist focus?
            <input
              maxLength={120}
              placeholder="Work, bar or musical landmark"
              value={place}
              onChange={(e) => locate(e.target.value)}
            />
          </label>
          <label>
            One specific next step
            <textarea
              maxLength={400}
              rows={3}
              value={advice}
              onChange={(e) => advise(e.target.value)}
            />
          </label>
          <small>Once saved, the review stays with this performance.</small>
        </>
      )}
      <div className="mu-row">
        {page > 0 && (
          <button disabled={busy} onClick={() => go(page - 1)}>
            Back
          </button>
        )}
        <button
          className="primary"
          disabled={!enabled || busy}
          onClick={() => (page + 1 < total ? go(page + 1) : void save())}
        >
          {page + 1 < total ? 'Continue →' : busy ? 'Saving…' : 'Save independent review'}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

export function FirstReading({ q }: { q: Plan }) {
  const [by, name] = useState('');
  const [title, identify] = useState('');
  const [fresh, verify] = useState(false);
  const [notes, mark] = useState<string>();
  const [pulse, time] = useState<string>();
  const [cue, advise] = useState('');
  const [busy, wait] = useState(false);
  const [saved, finish] = useState(false);
  const [error, warn] = useState('');
  const duplicate = q.fresh.used.has(normalized(title));
  const valid =
    by.trim() && title.trim() && !duplicate && fresh && notes && pulse && cue.trim();
  async function save() {
    if (!valid || busy) return;
    const ts = Date.now();
    const state = store.settings.concert;
    const readings = state?.readings ?? [];
    const recent = freshMusic(readings, store.sessions, ts);
    if (recent.used.has(normalized(title)) || recent.teacherToday) {
      warn('Choose a new page on another day.');
      return;
    }
    wait(true);
    try {
      const reading = {
        ts,
        by: by.trim(),
        title: title.trim(),
        fresh,
        notes: notes === 'yes',
        pulse: pulse === 'yes',
        cue: cue.trim(),
      };
      await store.writeSettings({
        concert: { ...state, readings: [reading, ...readings] },
      });
      finish(true);
      window.scrollTo(0, 0);
    } catch {
      warn('Couldn’t save the check. Please try again.');
      wait(false);
    }
  }
  if (saved) return <Returned base={q.base} />;
  return (
    <>
      <section className="mu-panel ct-form">
        <span className="mu-label">Unfamiliar music · MIDI</span>
        <h2>One fresh page</h2>
        <p>
          Choose one timed paper at Stage 9. The latest new draw counts across all your
          programmes. The exam shows which papers are available.
        </p>
        <a className="action primary" href="#/exam?stage=virtuoso">
          Open Stage 9 papers →
        </a>
        <small>
          Choose Sight-reading or Unseen piece. Screen previews earn no evidence.
        </small>
      </section>
      <section className="mu-panel ct-form">
        <span className="mu-label">Any piano · Teacher option</span>
        <h2>Pass this to your teacher</h2>
        {q.fresh.teacherToday && !busy ? (
          <p>Today’s teacher check is saved. Use a different page another day.</p>
        ) : (
          <>
            <p>
              Choose an unfamiliar advanced passage with independent hands and a change of
              texture. Set a reasonable pulse. Allow 30 seconds to look, then hear one
              uninterrupted attempt without help.
            </p>
            <small>{consent}</small>
            <label>
              Teacher alias
              <input maxLength={40} value={by} onChange={(e) => name(e.target.value)} />
            </label>
            <label>
              Work, edition and bars
              <input
                maxLength={140}
                value={title}
                onChange={(e) => identify(e.target.value)}
              />
            </label>
            {duplicate && (
              <small role="alert">
                That page was already used. Please choose another.
              </small>
            )}
            <label className="ls-tick">
              <input
                type="checkbox"
                checked={fresh}
                onChange={(e) => verify(e.target.checked)}
              />
              I’m the piano teacher. I chose this unseen passage and heard the first
              attempt as described.
            </label>
            <b>Were the notes and textures secure across both hands?</b>
            <Options
              choices={{ yes: 'Yes', no: 'Not yet' }}
              value={notes}
              onPick={mark}
            />
            <b>Did the pulse carry through without a restart?</b>
            <Options
              choices={{ yes: 'Yes', no: 'Not yet' }}
              value={pulse}
              onPick={time}
            />
            <label>
              One concrete observation for next time
              <textarea
                rows={2}
                maxLength={320}
                value={cue}
                onChange={(e) => advise(e.target.value)}
              />
            </label>
            <button
              className="primary"
              disabled={!valid || busy}
              onClick={() => void save()}
            >
              Save first reading
            </button>
            {error && <p role="alert">{error}</p>}
          </>
        )}
      </section>
    </>
  );
}
