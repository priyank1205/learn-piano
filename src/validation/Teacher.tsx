import { use, useRef, useState } from 'react';
import Sheet from '../reading/Sheet.tsx';
import { checkScore } from './music.ts';
import TakePlayer from '../daily/TakePlayer.tsx';
import { store } from '../store/index.ts';
import type { Check, ProgressPlan } from './plan.ts';
import {
  blindPack,
  blindPair,
  decodeReview,
  download,
  listenFor,
  parseVerdict,
  questions,
  type Verdict,
} from './review.ts';

export default function Teacher({
  plan,
  first,
  last,
}: {
  plan: ProgressPlan;
  first: Check;
  last: Check;
}) {
  const [a, b] = blindPair(first, last);
  const [code, setCode] = useState('');
  const [error, fail] = useState('');
  const [busy, wait] = useState(false);
  const [viaFile, choose] = useState(false);
  const { target, base } = plan;
  const sheet = useRef<HTMLDivElement>(null);
  const score = use(checkScore(target));
  function exportPair() {
    const writer = new XMLSerializer();
    const lines = Array.from(sheet.current!.querySelectorAll('svg.read-system'), (line) =>
      writer.serializeToString(line)
    );
    download(blindPack(target, first, last, lines), 'text/html', 'two-piano-takes.html');
  }
  async function save(v: Verdict | undefined) {
    if (!v) {
      fail(
        viaFile
          ? 'Use the full feedback code for these two takes.'
          : 'Fill in each choice and add one suggestion.'
      );
      return;
    }
    if (busy) return;
    wait(true);
    try {
      const state = store.settings.validation;
      await store.writeSettings({
        validation: { ...state, feedback: { ...state?.feedback, [last.id]: v } },
      });
      window.location.replace(base);
    } catch {
      fail('Couldn’t save feedback. Try again.');
      wait(false);
    }
  }
  return (
    <>
      <div>
        <span className="date-line">Independent listening</span>
        <h1>Two takes, one passage</h1>
      </div>
      <div className="proof-options">
        {[false, true].map((file) => (
          <button
            key={String(file)}
            aria-pressed={file === viaFile}
            onClick={() => {
              choose(file);
              fail('');
            }}
          >
            {file ? 'Share a file' : 'Pass this screen'}
          </button>
        ))}
      </div>
      <div className="proof-box">
        <h2>{target.work.title}</h2>
        <small>
          {target.bars} · {target.bpm} bpm
        </small>
        <div ref={sheet}>
          <Sheet score={score} bar={0} whole />
        </div>
      </div>
      {viaFile ? (
        <section className="proof-box">
          <h2>Get a second opinion</h2>
          <p>
            Send the downloaded page yourself to someone you trust. It includes your two
            MIDI takes, the passage and a random code. Dates, grades and names stay out.
          </p>
          <button type="button" onClick={exportPair}>
            Download listening page
          </button>
          <p>Ask them to open it in a browser, listen and send you their code.</p>
          <label>
            Feedback code
            <textarea
              maxLength={4096}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="AB1.…"
            />
          </label>
          <button
            className="primary"
            disabled={!code.trim() || busy}
            onClick={() => void save(decodeReview(code.trim(), last.id))}
          >
            Save feedback
          </button>
        </section>
      ) : (
        <form
          className="proof-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void save(
              parseVerdict(
                { ...Object.fromEntries(new FormData(e.currentTarget)), pair: last.id },
                last.id
              )
            );
          }}
        >
          <div className="proof-box">
            <p>{listenFor}</p>
            <TakePlayer
              first={a.measured!.take}
              latest={b.measured!.take}
              firstLabel={{ title: 'Take A' }}
              latestLabel={{ title: 'Take B' }}
            />
          </div>
          <div className="proof-box">
            {questions.map((q) => (
              <fieldset key={q.id}>
                <legend>{q.title}</legend>
                <div className="proof-options">
                  {Object.entries(q.choices).map(([k, v]) => (
                    <label key={k}>
                      <input type="radio" required name={q.id} value={k} /> {v}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            <label>
              One thing to practise next
              <textarea required maxLength={300} name="next" />
            </label>
            <small>
              This opinion will be saved on this device. It won’t change course grades.
            </small>
            <button className="primary" disabled={busy}>
              Save feedback
            </button>
          </div>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
