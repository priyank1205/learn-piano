import { useRef, useState } from 'react';
import { rooms, type Room } from './course.ts';
import { outcomes, type Result, type Mode, type Note } from './plan.ts';

function Choice({ value, pick }: { value?: Result; pick: (v: Result) => void }) {
  return (
    <div className="mu-row">
      {(Object.keys(outcomes) as Result[]).map((k) => (
        <button key={k} aria-pressed={value === k} onClick={() => pick(k)}>
          {outcomes[k]}
        </button>
      ))}
    </div>
  );
}

export default function Report({
  question,
  room,
  mode,
  concert,
  save,
  back,
}: {
  question: string;
  room: Room;
  mode: Mode;
  concert: boolean;
  save: (
    v: Pick<Note, 'result' | 'response' | 'words' | 'played' | 'together'>
  ) => Promise<void>;
  back: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [result, pick] = useState<Result>();
  const [response, hear] = useState<Result>();
  const [words, type] = useState('');
  const [received, accept] = useState(false);
  const [played, confirm] = useState(false);
  const [busy, wait] = useState(false);
  const [error, warn] = useState('');
  const live = mode === 'live';
  const valid = !!result && played && !busy && (!live || received);
  async function submit() {
    if (!result || !valid) return;
    wait(true);
    try {
      await save({
        result,
        response,
        words: words.trim(),
        played,
        together: live && received,
      });
    } catch {
      wait(false);
      warn('Couldn’t save your review. Your answers are still here. Please try again.');
    }
  }
  return (
    <section className="mu-panel">
      <span className="mu-label">
        {concert ? 'Whole performance' : 'One listening check'}
      </span>
      <h2>{question}</h2>
      <p>How did it feel to you?</p>
      {received && result ? (
        <b>You · {outcomes[result]}</b>
      ) : (
        <Choice value={result} pick={pick} />
      )}
      {live ? (
        <div className="mu-stack">
          {received ? (
            <div className="mu-note">
              <b>
                {rooms[room].partner} · {outcomes[response!]}
              </b>
              <p>{words}</p>
            </div>
          ) : (
            <>
              <small>
                Hand the screen to someone who played with you. Your answer will be
                hidden.
              </small>
              <button disabled={!result} onClick={() => dialog.current?.showModal()}>
                Pass to {rooms[room].partner.toLowerCase()} →
              </button>
            </>
          )}
          <dialog ref={dialog} className="en-private" aria-label="Partner feedback">
            <div className="mu-stack">
              <span className="mu-label">
                For the {rooms[room].partner.toLowerCase()}
              </span>
              <h2>{question}</h2>
              <Choice value={response} pick={hear} />
              <label className="mu-stack">
                Name one moment that worked or needs another try
                <textarea
                  rows={3}
                  value={words}
                  maxLength={320}
                  onChange={(e) => type(e.target.value)}
                />
              </label>
              <small>Your response is saved on this device. No name needed.</small>
              <div className="mu-row">
                <button
                  disabled={!response || !words.trim()}
                  className="primary"
                  onClick={() => {
                    accept(true);
                    dialog.current?.close();
                  }}
                >
                  Return to pianist
                </button>
                <button onClick={() => dialog.current?.close()}>Cancel</button>
              </div>
            </div>
          </dialog>
        </div>
      ) : (
        <label className="mu-stack">
          One moment to remember · optional
          <textarea
            rows={2}
            maxLength={320}
            value={words}
            onChange={(e) => type(e.target.value)}
          />
        </label>
      )}
      <label className="en-confirm">
        <input
          type="checkbox"
          checked={played}
          onChange={(e) => confirm(e.target.checked)}
        />
        {live
          ? 'We played ' +
            (concert ? 'the complete work without restarting' : 'the passage') +
            ' together in person. ' +
            rooms[room].cast +
            '.'
          : mode === 'recording'
            ? 'I played my part at the piano with the recording.'
            : 'I played my part at the piano and followed the other line.'}
      </label>
      <div className="mu-row">
        <button className="primary" disabled={!valid} onClick={() => void submit()}>
          {busy ? 'Saving…' : concert ? 'Save performance' : 'Save rehearsal'}
        </button>
        <button disabled={busy} onClick={back}>
          Back to rehearsal
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
