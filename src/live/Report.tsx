import { useRef, useState } from 'react';
import { keepRecording } from '../portfolio/save.ts';
import {
  audience,
  feelings,
  heard,
  outcomes,
  rooms,
  type Step,
  type Feeling,
} from './path.ts';
import { locationOf, type Response, type Entry, type Project } from './plan.ts';
import type { Observation } from './evidence.ts';
import { update } from './save.ts';

export type Attempt = {
  forecast?: Entry['forecast'];
  ts: number;
  duration: number;
  evidence: Observation;
  stopped: boolean;
  interrupted: boolean;
};
function Witness({ value, submit }: { value?: Response; submit: (v: Response) => void }) {
  const screen = useRef<HTMLDialogElement>(null);
  const [source, choose] = useState<Response['source']>('listener');
  const [flow, pick] = useState<Response['heard']>();
  const [note, type] = useState('');
  if (value)
    return (
      <div className="ls-landing">
        <span className="mu-label">{value.source}</span>
        <b>{heard[value.heard]}</b>
        <p>{value.note}</p>
      </div>
    );
  return (
    <div className="mu-stack">
      <b>What reached the room?</b>
      <small>
        Let someone who was there answer privately before you discuss it. Without feedback
        this saves as practice.
      </small>
      <button onClick={() => screen.current?.showModal()}>
        Pass the screen to a listener →
      </button>
      <dialog className="ls-listener" ref={screen} aria-label="For the listener">
        <div className="mu-stack">
          <span className="mu-label">For the listener</span>
          <h2>How did the music flow?</h2>
          <div className="mu-row">
            {(['listener', 'teacher'] as const).map((k) => (
              <button key={k} aria-pressed={source === k} onClick={() => choose(k)}>
                {k === 'teacher' ? 'Teacher' : 'Listener'}
              </button>
            ))}
          </div>
          <div className="mu-stack">
            {(Object.keys(heard) as Response['heard'][]).map((k) => (
              <button key={k} aria-pressed={flow === k} onClick={() => pick(k)}>
                {heard[k]}
              </button>
            ))}
          </div>
          <label className="mu-stack">
            Describe one moment that stood out
            <textarea
              rows={2}
              value={note}
              onChange={(e) => type(e.target.value)}
              maxLength={320}
              placeholder="It stayed with me when…"
            />
          </label>
          <small>
            No name needed. Your response stays on this device and in any backups the
            pianist makes.
          </small>
          <div className="mu-row">
            <button
              className="primary"
              disabled={!flow || !note.trim()}
              onClick={() => {
                if (flow) submit({ source, heard: flow, note: note.trim() });
                screen.current?.close();
              }}
            >
              Return to pianist
            </button>
            <button onClick={() => screen.current?.close()}>Cancel</button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
const attest: Record<Step, string> = {
  opening: 'I played the opening phrase and gave it an ending.',
  slip: 'I left out a note deliberately and played on.',
  blank: 'I started from my landmark without help and played two bars.',
  noise: 'I paused on the signal and played on from the landmark.',
  dress: 'I performed the whole work or set privately.',
  friend: 'I played the whole work for a trusted listener in person.',
  group: 'I played the whole work for at least two people in the room.',
  stage:
    'This was a live event. I played the entire work or set for at least two people in the room.',
};
export default function Report({
  attempt: a,
  p,
  step,
  before,
  finish,
  back,
}: {
  attempt: Attempt;
  p: Project;
  step: Step;
  before: Feeling;
  finish: (ts: number) => void;
  back: () => void;
}) {
  const [outcome, choose] = useState<Entry['outcome'] | undefined>(
    a.stopped ? 'stopped' : undefined
  );
  const [after, select] = useState<Feeling>();
  const [did, confirm] = useState(false);
  const [note, type] = useState('');
  const [response, receive] = useState<Response>();
  const [keep, include] = useState(false);
  const [busy, wait] = useState(false);
  const [error, warn] = useState('');
  const [kept, remember] = useState<string>();
  const { recording, issue, checked, attacks } = a.evidence;
  const stopped = outcome === 'stopped';
  const practice = stopped || outcome === 'restart' || a.interrupted || checked === false;
  const live = audience(step) && !practice;
  const eligible = !!outcome && !busy && (practice || did);
  async function save() {
    if (!eligible || !outcome) return;
    wait(true);
    warn('');
    let take = kept;
    try {
      if (keep && recording && !stopped && !take) {
        await keepRecording(recording);
        take = recording.performance.id;
        remember(take);
      }
      await update(p, {
        step,
        key: p.key,
        ts: a.ts,
        forecast: a.forecast,
        duration: a.duration,
        mark: locationOf(p),
        intention: p.intention,
        before,
        after,
        outcome,
        didTask: did && !practice,
        note: note.trim(),
        response: live ? response : undefined,
        checked,
        take,
      });
      finish(a.ts);
    } catch {
      warn(
        take
          ? 'Your take is in Portfolio. Try saving your reflection again.'
          : 'Couldn’t save on this device. Your choices are still here. Try again.'
      );
      wait(false);
    }
  }
  return (
    <>
      <div className="mu-stack">
        <span className="mu-label">
          {p.title} · {rooms[step].title}
        </span>
        <h1>{a.stopped ? 'Take a moment' : 'How did it go?'}</h1>
      </div>
      <section className="mu-panel ls-review">
        {a.stopped ? (
          <p>
            You stopped. That’s okay. Leave yourself one clue for next time if you like.
          </p>
        ) : (
          <>
            <h3>{rooms[step].listen}</h3>
            <div className="mu-row">
              {(Object.keys(outcomes) as Entry['outcome'][]).map((k) => (
                <button
                  key={k}
                  disabled={!!response}
                  aria-pressed={outcome === k}
                  onClick={() => {
                    choose(k);
                    confirm(false);
                  }}
                >
                  {outcomes[k]}
                </button>
              ))}
            </div>
          </>
        )}
        {checked !== undefined && (
          <p>
            Landmark check ·{' '}
            {checked
              ? 'The first ' + attacks + ' piano attacks matched.'
              : 'The first keys differed from the practice score.'}
          </p>
        )}
        {a.interrupted && (
          <p>The cue was interrupted. Save as practice and try again when ready.</p>
        )}
        {issue && <small>{issue} Progress will use your own report.</small>}
        {outcome && (
          <>
            {live && <Witness value={response} submit={receive} />}
            <label className="mu-stack">
              One thing to remember · optional
              <input
                maxLength={240}
                value={note}
                onChange={(e) => type(e.target.value)}
                placeholder="What helped, or what would you change?"
              />
            </label>
            <label className="mu-row">
              How do you feel now?
              <select
                value={after ?? ''}
                onChange={(e) => select((e.target.value as Feeling) || undefined)}
              >
                <option value="">Skip</option>
                {(Object.keys(feelings) as Feeling[]).map((k) => (
                  <option key={k} value={k}>
                    {feelings[k]}
                  </option>
                ))}
              </select>
            </label>
            {recording && !stopped && (
              <label className="ls-tick">
                <input
                  type="checkbox"
                  checked={keep}
                  disabled={!!kept}
                  onChange={(e) => include(e.target.checked)}
                />
                Keep my {attacks} MIDI attacks in Portfolio for listening
              </label>
            )}
            {!practice && (
              <label className="ls-tick">
                <input
                  type="checkbox"
                  checked={did}
                  onChange={(e) => confirm(e.target.checked)}
                />
                {attest[step]}
              </label>
            )}
            <div className="mu-row">
              <button
                disabled={!eligible}
                onClick={() => void save()}
                className="primary"
              >
                {busy
                  ? 'Saving…'
                  : practice ||
                      (live && (!response || response.heard === 'lost')) ||
                      (step === 'slip' && outcome === 'rejoined')
                    ? 'Save as practice'
                    : 'Save reflection'}
              </button>
              {!practice && (
                <button
                  className="text-link"
                  disabled={busy || !!response}
                  onClick={() => {
                    choose('stopped');
                    include(false);
                    confirm(false);
                  }}
                >
                  I didn’t finish
                </button>
              )}
            </div>
          </>
        )}
        <button disabled={busy} className="text-link" onClick={back}>
          Discard reflection
        </button>
        {error && <p role="alert">{error}</p>}
      </section>
    </>
  );
}
