import { useRef, useState } from 'react';
import { instruments, results, sources, type Instrument, type Report } from './plan.ts';
export function Piano({
  value,
  change,
}: {
  value: Instrument;
  change: (v: Instrument) => void;
}) {
  return (
    <label className="mu-row ex-device">
      My instrument
      <select value={value} onChange={(e) => change(e.target.value as Instrument)}>
        {Object.entries(instruments).map(([key, name]) => (
          <option value={key} key={key}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Feedback({
  instrument,
  question,
  action,
  complete,
  save,
  allowed,
  concert = false,
  blocked = false,
  readings,
}: {
  instrument: Instrument;
  question: string;
  action: string;
  complete: string;
  save: (r: Report) => Promise<void>;
  allowed: boolean;
  concert?: boolean;
  blocked?: boolean;
  readings?: { words: string[]; chosen: 0 | 1 };
}) {
  const [source, choose] = useState<Report['source']>('self');
  const [result, mark] = useState<Report['result']>();
  const [note, type] = useState('');
  const [confirmed, confirm] = useState(false);
  const [busy, wait] = useState(false);
  const [error, fail] = useState('');
  const listen = useRef<HTMLDialogElement>(null);
  const [answer, answerWith] = useState('');
  const [guess, pick] = useState<0 | 1 | 'unsure'>();
  const [received, accept] = useState(false);
  const mismatch = received && readings && guess !== readings.chosen;
  function open() {
    answerWith('');
    pick(undefined);
    listen.current?.showModal();
  }
  function receive() {
    if (!answer.trim() || (readings && guess === undefined)) return;
    type(answer.trim());
    accept(true);
    confirm(false);
    mark(readings && guess !== readings.chosen ? 'faint' : undefined);
    listen.current?.close();
  }
  const ready =
    !!result &&
    note.trim() &&
    confirmed &&
    !busy &&
    !blocked &&
    !(mismatch && result === 'clear');
  async function submit() {
    if (!ready || !result) return;
    wait(true);
    try {
      await save({
        ts: Date.now(),
        source,
        result,
        note: note.trim(),
        instrument,
        heard: received && readings ? guess : undefined,
      });
    } catch {
      fail('Your note is still here. Couldn’t save it on this device. Please try again.');
      wait(false);
    }
  }
  return (
    <section className="mu-panel ex-feedback">
      <span className="mu-label">One listening question</span>
      <h2>{question}</h2>
      <label className="mu-row">
        Who listened?
        <select
          value={source}
          onChange={(e) => {
            choose(e.target.value as Report['source']);
            confirm(false);
            accept(false);
            mark(undefined);
            type('');
          }}
        >
          {Object.entries(sources).map(([k, v]) => (
            <option value={k} key={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      {source !== 'self' && (
        <>
          <p>
            Ask before explaining your aim. Enter their words below or let them answer on
            this screen.
          </p>
          {!received && (
            <button disabled={busy || blocked} onClick={open}>
              Hide my intention · Pass the screen
            </button>
          )}
          <dialog ref={listen} className="ex-listener" aria-label="Independent listening">
            <div className="mu-stack">
              <span className="mu-label">For the {source}</span>
              <h2>What did you hear?</h2>
              <p>
                {concert
                  ? 'Listen to the complete performance.'
                  : 'Ask the pianist to play their chosen version once.'}
              </p>
              <label className="mu-stack">
                Describe one moment in your own words
                <textarea
                  value={answer}
                  rows={3}
                  maxLength={320}
                  onChange={(e) => answerWith(e.target.value)}
                />
              </label>
              {answer.trim() && readings && (
                <>
                  <b>Which word comes closer?</b>
                  <div className="mu-row">
                    {readings.words.map((word, i) => (
                      <button
                        key={word}
                        aria-pressed={guess === i}
                        onClick={() => pick(i === 0 ? 0 : 1)}
                      >
                        {word}
                      </button>
                    ))}
                    <button
                      aria-pressed={guess === 'unsure'}
                      onClick={() => pick('unsure')}
                    >
                      Hard to tell
                    </button>
                  </div>
                </>
              )}
              <small>
                The pianist can keep this note on this device. No name needed.
              </small>
              <div className="mu-row">
                <button
                  disabled={!answer.trim() || (!!readings && guess === undefined)}
                  className="primary"
                  onClick={receive}
                >
                  Return to pianist
                </button>
                <button onClick={() => listen.current?.close()}>Cancel</button>
              </div>
            </div>
          </dialog>
          {received && readings && (
            <p role="status">
              {guess === 'unsure'
                ? 'The contrast was hard to hear.'
                : 'They heard “' + readings.words[guess!] + '”.'}{' '}
              {mismatch
                ? 'Try one clearer change before repeating the phrase.'
                : 'Your intention came across. Check that the sound felt easy too.'}
            </p>
          )}
        </>
      )}
      <label className="mu-stack">
        {source === 'self' ? 'What did you hear?' : 'What did they hear?'}
        <textarea
          readOnly={received}
          rows={2}
          maxLength={320}
          placeholder="One moment that stood out…"
          value={note}
          onChange={(e) => type(e.target.value)}
        />
      </label>
      <div className="mu-row" role="group" aria-label="How did the idea come across?">
        {(Object.keys(results) as Report['result'][]).map((k) => (
          <button
            key={k}
            disabled={!!mismatch && k === 'clear'}
            aria-pressed={k === result}
            onClick={() => mark(k)}
          >
            {results[k]}
          </button>
        ))}
      </div>
      {result === 'uneasy' && (
        <p role="status">
          Stop playing for today. Ask a teacher to check the movement before you return.
        </p>
      )}
      {result === 'clear' && (!allowed || (concert && source !== 'teacher')) && (
        <small>
          {!allowed
            ? 'This saves an exploration. Return with the required instrument to count it.'
            : 'One successful performance needs a teacher’s feedback.'}
        </small>
      )}
      <label className="ex-confirm">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => confirm(e.target.checked)}
        />{' '}
        {complete}
        {source !== 'self'
          ? ' I received this feedback in person or on my recording.'
          : ''}
      </label>
      <button disabled={!ready} className="primary" onClick={() => void submit()}>
        {busy ? 'Saving…' : action}
      </button>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
