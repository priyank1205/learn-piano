import { use, useState } from 'react';
import { useTake } from '../exam/useStage.ts';
import { useMidiState } from '../midi.ts';
import Keyboard from '../ear/Keyboard.tsx';
import Sheet from '../reading/Sheet.tsx';
import { store } from '../store/index.ts';
import { checkScore, measure } from './music.ts';
import {
  checkHistory,
  flowText,
  recallText,
  type Check,
  type Flow,
  type Measurement,
  type ProgressPlan,
  type Recall,
  type Target,
} from './plan.ts';
import '../first/first.css';
import '../reading/reading.css';

function Midi({
  target,
  hidden,
  done,
  stop,
}: {
  target: Target;
  hidden: boolean;
  done: (m: Measurement) => void;
  stop: () => void;
}) {
  const score = use(checkScore(target));
  const midi = useMidiState();
  const take = useTake(
    score.study,
    target.bpm,
    false,
    (played) => {
      const m = measure(target, score, played, store.settings);
      if (m) done(m);
      else stop();
    },
    stop
  );
  const keys = score.steps.flatMap((s) => s.keys);
  return (
    <div className="reading">
      {!hidden && <Sheet score={score} bar={0} whole />}
      <div className="read-coach">
        <div aria-live="polite">
          <strong>
            {take.count ||
              (take.running
                ? 'Keep going'
                : midi.connectedInput
                  ? 'One take'
                  : 'Connect a MIDI keyboard')}
          </strong>
          <span>
            {target.bpm} bpm · {score.study.meter} beats to count in
          </span>
        </div>
        <div className="read-buttons">
          {take.running ? (
            <button onClick={take.halt}>Stop</button>
          ) : (
            <button
              disabled={!midi.connectedInput || take.busy}
              className="primary"
              onClick={() => void take.begin()}
            >
              Start count-in
            </button>
          )}
        </div>
      </div>
      {take.error && <p role="alert">{take.error}</p>}
      <div hidden={hidden}>
        <Keyboard
          preview={false}
          play={take.play}
          fixed
          connect={() => {}}
          range={[Math.min(...keys), Math.max(...keys)]}
          caption={midi.connectedInput ? 'MIDI · Connected' : 'MIDI · Offline'}
          disabled={take.running}
          noteLabelsOnly
        />
      </div>
    </div>
  );
}
function SelfScore({ target }: { target: Target }) {
  const score = use(checkScore(target));
  return (
    <div className="reading">
      <Sheet score={score} bar={0} whole />
    </div>
  );
}
export default function CheckIn({ plan }: { plan: ProgressPlan }) {
  const { target, base, method } = plan;
  const midi = method === 'midi';
  const [started] = useState(Date.now);
  const [recall, remember] = useState<Recall>();
  const [captured, capture] = useState<Measurement>();
  const [cold, keepCold] = useState<Measurement>();
  const [flow, set] = useState<Flow>();
  const [bar, chooseBar] = useState('');
  const [stopped, stop] = useState(false);
  const [busy, wait] = useState(false);
  const [error, fail] = useState('');
  async function save() {
    if (!flow || busy || (midi && !captured)) return;
    const ts = Date.now();
    const state = store.settings.validation;
    if (!checkHistory(state, target, method, ts).open) {
      fail('There’s already a check for this week. Return to progress to see it.');
      return;
    }
    wait(true);
    try {
      const check: Check = {
        id: crypto.randomUUID(),
        ts,
        method,
        key: target.key,
        elapsed: Math.max(1, Math.round((ts - started) / 1000)),
        flow,
        reportedBar: !midi && flow !== 'steady' && bar ? Number(bar) : undefined,
        recall,
        measured: captured,
        memory: cold && { accuracy: cold.accuracy, skipped: cold.skipped },
        reverse: Math.random() < 0.5,
      };
      await store.writeSettings({
        validation: { ...state, checks: [...(state?.checks ?? []), check] },
      });
      window.location.replace(base);
    } catch {
      wait(false);
      fail('Couldn’t save. Your result is still here. Try again.');
    }
  }
  const hidden = !!plan.first && !recall;
  return (
    <section className="proof-stack">
      <div>
        <span className="date-line">
          {plan.first ? 'Weekly check' : 'Starting point'} · {target.bars} ·{' '}
          {target.selection.part === 'right' ? 'Right hand' : 'Both hands'}
        </span>
        <h1>{target.work.title}</h1>
      </div>
      {stopped ? (
        <section className="proof-box">
          <h2>No complete take</h2>
          <p>Nothing was saved. Check the keyboard connection, then try again.</p>
          <a className="action" href={base}>
            Back to my check
          </a>
        </section>
      ) : hidden ? (
        <section className="proof-box">
          <h2>What stayed with you?</h2>
          <p>
            Before looking at the score, try the passage once from memory. If you’ve
            already played or looked at this passage today, say so.
          </p>
          {midi && (
            <Midi
              key="memory"
              hidden
              target={target}
              stop={() => stop(true)}
              done={(m) => {
                keepCold(m);
                remember(!m.skipped && m.accuracy >= 0.9 ? 'remembered' : 'partial');
              }}
            />
          )}
          <div className="proof-options">
            {(midi
              ? (['needed', 'rehearsed', 'skip'] as const)
              : (['remembered', 'partial', 'needed', 'rehearsed', 'skip'] as const)
            ).map((k) => (
              <button key={k} onClick={() => remember(k)}>
                {recallText[k]}
              </button>
            ))}
          </div>
        </section>
      ) : (
        <>
          {!captured && (
            <section className="proof-box">
              <h2>One run with the score</h2>
              <p>
                {midi
                  ? 'Keep the pulse through a slip. The keys stay unlit.'
                  : 'Use your own piano. Aim for ' +
                    target.bpm +
                    ' bpm with a metronome. Play through once without restarting.'}
              </p>
              {midi ? (
                <Midi
                  key="score"
                  hidden={false}
                  target={target}
                  stop={() => stop(true)}
                  done={capture}
                />
              ) : (
                <SelfScore target={target} />
              )}
            </section>
          )}
          {(!midi || captured) && (
            <section className="proof-box">
              <h2>How did that run feel?</h2>
              <div className="proof-options">
                {(Object.keys(flowText) as Flow[]).map((k) => (
                  <button key={k} aria-pressed={flow === k} onClick={() => set(k)}>
                    {flowText[k]}
                  </button>
                ))}
              </div>
              {!midi && flow && flow !== 'steady' && (
                <label>
                  Where did it get tricky?{' '}
                  <select value={bar} onChange={(e) => chooseBar(e.target.value)}>
                    <option value="">Not sure</option>
                    {Array.from(
                      { length: target.selection.to - target.selection.from + 1 },
                      (_, i) => target.selection.from + i
                    ).map((n) => (
                      <option value={n} key={n}>
                        Bar {n}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <small>
                {midi
                  ? 'Your played notes stay on this device and in your backup.'
                  : 'Self-review only. No sound or notes are recorded.'}{' '}
                Save your first run, even if it was messy.
              </small>
              <button
                className="primary"
                onClick={() => void save()}
                disabled={!flow || busy}
              >
                {busy ? 'Saving…' : 'Save my check'}
              </button>
              {error && <p role="alert">{error}</p>}
            </section>
          )}
        </>
      )}
    </section>
  );
}
