import { useState } from 'react';
import { daysBetween } from '../store/weeks.ts';
import { store } from '../store/index.ts';
import type { Performance } from '../portfolio/capture.ts';
import {
  aspects,
  sourceText,
  type RecitalState,
  type Review,
  type Source,
  type Aspect,
  type WorkPlan,
} from './plan.ts';
import { workUrl } from './programmes.ts';
import Icon from '../Icon.tsx';

function useSave() {
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState(false);
  async function save(patch: RecitalState, url: string, restAt?: number) {
    if (busy) return;
    setBusy(true);
    fail(false);
    try {
      await store.writeSettings({
        recital: { ...store.settings.recital, ...patch },
        ...(restAt ? { technique: { ...store.settings.technique, restAt } } : {}),
      });
      window.location.replace(url);
    } catch {
      fail(true);
      setBusy(false);
    }
  }
  return {
    busy,
    save,
    error: error && <p role="alert">Couldn’t save. Your answers are here. Try again.</p>,
  };
}

export function Intention({ p }: { p: WorkPlan }) {
  const { w, plan } = p;
  const [value, set] = useState(plan?.text ?? '');
  const { busy, save, error } = useSave();
  const text = value.trim();
  return (
    <section className="rc-box">
      <span className="date-line">
        {w.independent ? 'Independent study' : 'Before you play'}
      </span>
      <h2>{w.independent ? 'Make your own plan' : 'What should we hear?'}</h2>
      <p>{w.cue}</p>
      {w.independent && (
        <p>
          Read the score alone. Mark a hard join and decide how you’ll solve it. Save your
          plan before the first performance. Ask for feedback afterwards.
        </p>
      )}
      <label>
        {w.independent ? 'My approach and what I want to hear' : 'My musical intention'}
        <textarea
          rows={3}
          maxLength={360}
          value={value}
          onChange={(e) => set(e.target.value)}
          placeholder={
            w.independent
              ? 'I’ll isolate… then reconnect… I want the listener to hear…'
              : 'I want the ending to sound…'
          }
        />
      </label>
      <div className="fit-actions">
        <button
          className="primary"
          disabled={!text || busy}
          onClick={() =>
            void save(
              {
                intentions: {
                  ...store.settings.recital?.intentions,
                  [w.id]: { ts: plan?.ts ?? Date.now(), text },
                },
              },
              workUrl(w)
            )
          }
        >
          Save my plan
        </button>
        {w.independent && (
          <a className="text-link" href={p.prep.url}>
            Read the score
          </a>
        )}
      </div>
      {error}
    </section>
  );
}

const checks: Record<Aspect, string> = {
  flow: 'Played every bar in order, without prompts, stops or restarts',
  ease: 'Comfortable movement',
  sound: 'The tune was clear and the sound controlled',
  shape: 'My musical idea came through',
  pedal: 'Pedal changes kept the harmony clear on a suitable piano',
};
export default function ReviewRun({
  p,
  take,
  now,
}: {
  p: WorkPlan;
  take?: Performance;
  now: number;
}) {
  const { w, plan } = p;
  const { busy, save, error } = useSave();
  const [step, setStep] = useState<'before' | 'playing' | 'review'>(
    take ? 'review' : 'before'
  );
  const prior = take ? p.history.find((h) => h.take?.id === take.id)?.r : undefined;
  const [source, by] = useState<Source>(prior?.source ?? 'self');
  const [marks, mark] = useState<Review['checks']>(prior?.checks ?? {});
  const [recalled, recall] = useState(prior?.recalled ?? false);
  const [own, independent] = useState(prior?.independent ?? false);
  const [note, write] = useState(prior?.note ?? '');
  const [bar, setBar] = useState(
    String(prior?.bar ?? take?.trace.faults[0]?.bar ?? w.restart)
  );
  const intention = prior?.intention ?? plan?.text ?? w.cue;
  const url = workUrl(w);
  const complete = aspects(w).every((key) => marks[key] === true);
  const validBar = Number.isInteger(+bar) && +bar >= 1 && +bar <= w.bars;
  const pause = marks.ease === false && (!take || daysBetween(take.ts, now) === 0);
  const ok =
    marks.ease !== undefined &&
    note.trim() &&
    (!w.independent || own) &&
    (complete || validBar);
  function submit() {
    if (!ok || busy) return;
    const r: Review = {
      id: w.id,
      ts: Date.now(),
      source,
      take: take?.id,
      intention,
      checks: marks,
      recalled,
      independent: own,
      note: note.trim(),
      bar: complete ? undefined : +bar,
    };
    const reviews = store.settings.recital?.reviews ?? [];
    void save(
      { reviews: [...reviews.filter((old) => !take || old.take !== take.id), r] },
      url + '&saved',
      pause ? r.ts : undefined
    );
  }
  if (step === 'playing')
    return (
      <section className="rc-live">
        <span className="rc-halo">
          <Icon name="piano" size={32} />
        </span>
        <h2>Take your time</h2>
        <p>One breath. Keep going through slips. Let the last sound fade.</p>
        <button className="primary" onClick={() => setStep('review')}>
          Finish &amp; reflect
        </button>
        <a href={url} className="text-link">
          Stop without saving
        </a>
      </section>
    );
  if (step === 'before')
    return (
      <section className="rc-box">
        <span className="date-line">At your piano · {w.bars} bars</span>
        <h2>One uninterrupted take</h2>
        <p>{intention}</p>
        {!p.recalled && (
          <p>
            First, close the score and try bars {w.restart}–{w.restart + 1} from memory.
            Then start the whole piece from bar 1.
          </p>
        )}
        <p>
          {p.source === 'teacher'
            ? 'Invite a teacher to watch and listen. '
            : p.source === 'listener'
              ? 'Invite a listener. '
              : ''}
          You can use a printed score. Put away guides and keep going after slips.
        </p>
        <div className="fit-actions">
          <button className="primary" onClick={() => setStep('playing')}>
            Begin performance
          </button>
        </div>
        <small>This is a live review. No recording or automatic grades.</small>
      </section>
    );
  return (
    <section className="rc-box">
      <span className="date-line">
        {take ? 'Kept MIDI take' : 'Live performance'} · {w.bars} bars
      </span>
      <h2>What came through?</h2>
      <p>{intention}</p>
      {take && (
        <a
          className="text-link"
          href={'#/portfolio?take=' + take.id + '&programme=' + w.id}
        >
          Listen again <Icon name="waveform" size={16} />
        </a>
      )}
      <label>
        Whose feedback is this?
        <select value={source} onChange={(e) => by(e.target.value as Source)}>
          {(['self', 'listener', 'teacher'] as const).map((s) => (
            <option key={s} value={s}>
              {sourceText[s]}
            </option>
          ))}
        </select>
      </label>
      <small>
        {source === 'self'
          ? 'Use your own judgement.'
          : 'Use feedback from someone who actually saw and heard this run.'}{' '}
        MIDI alone cannot judge movement, tone or pedal.
      </small>
      <fieldset>
        <legend>Did your hands, wrists and shoulders feel comfortable?</legend>
        <div className="fit-actions">
          <button
            aria-pressed={marks.ease === true}
            onClick={() => mark({ ...marks, ease: true })}
          >
            Yes
          </button>
          <button
            aria-pressed={marks.ease === false}
            onClick={() => mark({ ...marks, ease: false })}
          >
            I felt tension
          </button>
        </div>
      </fieldset>
      <fieldset>
        <legend>Tick what worked. Leave anything to revisit blank.</legend>
        {aspects(w)
          .filter((k) => k !== 'ease')
          .map((k) => (
            <label className="rc-tick" key={k}>
              <input
                type="checkbox"
                checked={!!marks[k]}
                onChange={(e) => mark({ ...marks, [k]: e.target.checked })}
              />
              {checks[k]}
            </label>
          ))}
      </fieldset>
      {pause && (
        <p role="status">
          You marked discomfort. Saving this note will also pause physical coaching for
          today.
        </p>
      )}
      {!p.recalled && (
        <label className="rc-tick">
          <input
            type="checkbox"
            checked={recalled}
            onChange={(e) => recall(e.target.checked)}
          />
          I also started at bar {w.restart} and played two bars from memory without help
        </label>
      )}
      {w.independent && (
        <label className="rc-tick">
          <input
            type="checkbox"
            checked={own}
            onChange={(e) => independent(e.target.checked)}
          />
          I prepared this piece from the score with my own plan, without a guided lesson
        </label>
      )}
      {!complete && (
        <label className="rc-bar">
          Bar to revisit (1–{w.bars})
          <input
            type="number"
            min={1}
            max={w.bars}
            value={bar}
            onChange={(e) => setBar(e.target.value)}
          />
        </label>
      )}
      <label>
        {complete ? 'One thing to keep' : 'One thing to try next'}
        <textarea
          rows={2}
          value={note}
          maxLength={450}
          onChange={(e) => write(e.target.value)}
          placeholder={complete ? 'What made it work?' : 'What did you notice?'}
        />
      </label>
      <small>
        {complete
          ? 'Counts as one performance day. Two takes on the same day count once.'
          : 'This saves a practice note and a specific next step.'}
      </small>
      <button disabled={!ok || busy} className="primary" onClick={submit}>
        {busy ? 'Saving…' : complete ? 'Save performance' : 'Save practice note'}
      </button>
      {error}
    </section>
  );
}
