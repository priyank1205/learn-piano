import { useEffect, useState } from 'react';
import { session } from '../audio/index.ts';
import { workFor } from '../diploma/course.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { nameOf, useLesson } from '../lesson/open.ts';
import { pieceUrl } from '../lesson/pieces/index.ts';
import { isOwn, type PieceId } from '../lesson/plan.ts';
import { pieceAttempts, pieceProgress } from '../lesson/progress.ts';
import { pageOf, useEdition, useEngraved } from '../lesson/score.ts';
import { midi, useMidiState } from '../midi.ts';
import Sheet from '../reading/Sheet.tsx';
import { arrangement, example, type Score } from '../reading/music.ts';
import '../reading/reading.css';
import { useAudition } from '../song/useAudition.ts';
import { store, useProgressStore } from '../store/index.ts';
import { keyName } from '../theory.ts';
import type { Save } from './PianoBridge.tsx';
import { follow, octaveChange, type Played } from './play.ts';
import {
  aspectName,
  otherPiano,
  aspects,
  compactScore,
  rangeUrl,
  remember,
  sizeOf,
  switchPiano,
  transferPlan,
  type Aspect,
  type BarCheck,
  type Proof,
} from './range.ts';

const listenFor = {
  range: 'Find the new landing first. Play the whole bar slowly, in the written octaves.',
  voicing:
    'Sing the top line, then play both hands. Can you still follow that line over the bass?',
  pedal:
    'Listen through each harmony change. Does the sound clear without a gap? Leave the pedal up if the music calls for it.',
};
const source = { midi: 'MIDI', self: 'Self-check', teacher: 'Teacher feedback' };

function PlayCheck({
  score,
  port,
  record,
}: {
  score: Score;
  port: string;
  record: (clear: boolean, by: Proof) => Promise<boolean>;
}) {
  const [playing, set] = useState<Played>();
  const running = !!playing && !playing.issue && playing.at < score.steps.length;
  useEffect(() => {
    if (!running) return;
    const off = midi.subscribe((e) =>
      set((old) => old && follow(score.steps, old, e, port))
    );
    const unplug = midi.onDisconnect(() => set(undefined));
    const hide = () => {
      if (document.hidden) set(undefined);
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      off();
      unplug();
      document.removeEventListener('visibilitychange', hide);
    };
  }, [running, score, port]);
  const next = playing && score.steps[playing.at];
  return (
    <div className="bridge-stack">
      <div aria-live="polite">
        {playing?.issue ||
          (playing
            ? next
              ? 'Group ' +
                (playing.at + 1) +
                ' of ' +
                score.steps.length +
                ' · ' +
                next.keys.map(keyName).join(' + ')
              : 'All written notes matched.'
            : 'MIDI checks the main notes in order. Take your time and leave out ornaments.')}
      </div>
      <div className="bridge-actions">
        {playing && !next ? (
          <button
            className="primary"
            onClick={async () => {
              if (await record(true, 'midi')) set(undefined);
            }}
          >
            Save MIDI result
          </button>
        ) : (
          !running && (
            <button
              className="primary"
              onClick={() => {
                session.stopClip();
                set({ at: 0 });
              }}
            >
              {playing ? 'Start again' : 'Start MIDI check'}
            </button>
          )
        )}
        {playing && <button onClick={() => set(undefined)}>Cancel</button>}
      </div>
    </div>
  );
}

function Notes({
  check,
  write,
}: {
  check: BarCheck;
  write: (p: BarCheck) => Promise<boolean>;
}) {
  const [printed, label] = useState(check.printed ?? '');
  const [fingering, note] = useState(check.fingering ?? '');
  const changed =
    printed !== (check.printed ?? '') || fingering !== (check.fingering ?? '');
  return (
    <details>
      <summary>
        {check.printed ? 'My score · ' + check.printed : 'My printed bar'}
        {check.fingering ? ' · ' + check.fingering : ' & fingering'}
      </summary>
      <form
        className="bridge-stack"
        onSubmit={(e) => {
          e.preventDefault();
          void write({ printed, fingering });
        }}
      >
        <p>
          Repeats and pickups can change the numbering. Match the notes above to your own
          edition.
        </p>
        <label>
          Page or bar in my score
          <input
            maxLength={48}
            value={printed}
            onChange={(e) => label(e.target.value)}
            placeholder="Page 3, bar 47"
          />
        </label>
        <label>
          My fingering
          <input
            maxLength={160}
            value={fingering}
            onChange={(e) => note(e.target.value)}
            placeholder="LH 5–2–1, then move"
          />
        </label>
        <button disabled={!changed}>{changed ? 'Save notes' : 'Saved'}</button>
      </form>
    </details>
  );
}

type Plan = ReturnType<typeof transferPlan>;
function Bar({
  id,
  bar,
  plan,
  save,
  time,
}: {
  id: PieceId;
  bar: number;
  plan: Plan;
  save: Save;
  time: (t: number) => void;
}) {
  const copy = useEngraved(id);
  const written = useEdition(id, false);
  const piece = useLesson(id, !!workFor(id));
  const { settings: s } = useProgressStore();
  const large = sizeOf(s) === 88;
  const [compact, toggle] = useState(false);
  const [by, choose] = useState<'self' | 'teacher'>('self');
  const [aspect, focus] = useState<Aspect>(
    () => aspects.find((a) => !plan.clear(bar, a)) ?? 'range'
  );
  const { prepare, busy, stop, issue } = useAudition();
  const input = useMidiState().connectedInput;
  const check = plan.checks[bar] ?? {};
  const [full] = useState(() => arrangement(pageOf(id, bar, bar, 'As written', written)));
  const [small] = useState(() => arrangement(pageOf(id, bar, bar, '61-key copy', copy)));
  const score = compact ? small : full;
  const section =
    bar === 0
      ? piece.sections[0]
      : piece.sections.find((x) => x.from <= bar && x.to >= bar);
  const changes = full.steps.flatMap((step) => {
    const before = small.steps.find((s) => Math.abs(s.at - step.at) < 0.001)?.keys ?? [];
    const change = octaveChange(before, step.keys);
    return change ? [change] : [];
  });
  const moves = [...new Set(changes)];
  const write = (patch: BarCheck) =>
    save({ transfer: remember(store.settings.transfer, id, copy.moved, bar, patch) });
  async function record(clear: boolean, by: Proof) {
    const ts = Date.now();
    const ok = await write({ [aspect]: { ts, by, clear } });
    if (ok) time(ts);
    return ok;
  }
  const result = check[aspect];
  const next = plan.progress
    .find((p) => p.aspect === aspect)
    ?.open.find((b) => b !== bar);
  const later = aspects.find((a) => !plan.clear(bar, a));
  const mismatch = s.piano?.profiles[88]?.port;
  return (
    <>
      <p>
        {section?.title} ·{' '}
        {moves.length
          ? moves.slice(0, 3).join(' · ') + (moves.length > 3 ? ' …' : '')
          : 'Check the octave against your printed score.'}
      </p>
      <div className="bridge-actions">
        {['61-key copy', 'As written'].map((label, i) => (
          <button
            key={label}
            aria-pressed={compact === (i === 0)}
            onClick={() => {
              stop();
              toggle(i === 0);
            }}
          >
            {label}
          </button>
        ))}
        <button
          disabled={busy}
          onClick={async () => {
            if (await prepare(true))
              session.playClip(
                example(score, Math.max(30, Math.round(piece.tempo * 0.55)))
              );
          }}
        >
          Listen slowly
        </button>
        <button className="text-link" onClick={stop}>
          Stop
        </button>
      </div>
      {issue && <p role="alert">{issue}</p>}
      {moves.length > 3 && (
        <details>
          <summary>All octave changes</summary>
          <p>{moves.join(' · ')}</p>
        </details>
      )}
      <Sheet score={score} bar={0} whole />
      {full.marks.some((m) => m.tick === 0 && (m.tie || m.tied?.length)) && (
        <small>For this bar alone, play any tied notes again at the start.</small>
      )}
      <Notes check={check} write={write} />
      {!large ? (
        <div className="bridge-stack">
          <p>
            Preview any bar here. Switch when you’re at an 88-key piano to check your
            playing.
          </p>
          <button className="primary" onClick={() => void save(switchPiano(s, 88))}>
            Switch to 88 keys
          </button>
        </div>
      ) : compact ? (
        <button
          onClick={() => {
            stop();
            toggle(false);
          }}
        >
          Show written notes to check this bar
        </button>
      ) : (
        <>
          <div className="bridge-actions">
            {aspects.map((a) => (
              <button key={a} aria-pressed={aspect === a} onClick={() => focus(a)}>
                {plan.clear(bar, a) ? '✓ ' : ''}
                {aspectName[a]}
              </button>
            ))}
          </div>
          <p>{listenFor[aspect]}</p>
          {result && (
            <strong role="status">
              {plan.clear(bar, aspect) ? 'Checked' : 'Try again'} · {source[result.by]} ·{' '}
              {new Date(result.ts).toLocaleDateString()}
            </strong>
          )}
          {aspect === 'range' &&
            input &&
            full.steps.length > 0 &&
            (otherPiano(s, input.id) || (mismatch && input.id !== mismatch) ? (
              <a className="text-link" href={rangeUrl()}>
                Different input · Check your piano first →
              </a>
            ) : (
              <PlayCheck score={full} key={input.id} port={input.id} record={record} />
            ))}
          {aspect === 'range' && !input && (
            <button
              className="text-link"
              disabled={busy}
              onClick={() => void prepare(false)}
            >
              Connect MIDI for a note check →
            </button>
          )}
          <details open={aspect !== 'range' || !input}>
            <summary>
              {aspect === 'range' ? 'Check by ear or with a teacher' : 'Listening check'}
            </summary>
            <div className="bridge-stack">
              <p>
                {aspect === 'range'
                  ? 'Use this after playing on a full piano.'
                  : 'Listen to the sound yourself or ask your teacher.'}{' '}
                Saved separately from MIDI and lesson grades.
              </p>
              <div className="bridge-actions">
                <select
                  aria-label="Feedback from"
                  value={by}
                  onChange={(e) => choose(e.target.value as typeof by)}
                >
                  <option value="self">Self-check</option>
                  <option value="teacher">Teacher feedback</option>
                </select>
                <button onClick={() => void record(true, by)}>
                  {aspect === 'range' ? 'Played as written' : 'Clear'}
                </button>
                <button onClick={() => void record(false, by)}>Needs work</button>
              </div>
            </div>
          </details>
          {plan.clear(bar, aspect) &&
            (next !== undefined ? (
              <a className="action primary" href={rangeUrl(id, next)}>
                Next · Bar {next} →
              </a>
            ) : later ? (
              <button className="primary" onClick={() => focus(later)}>
                Next · {aspectName[later]}
              </button>
            ) : plan.next !== undefined ? (
              <a href={rangeUrl(id, plan.next)} className="action primary">
                Continue · Bar {plan.next} →
              </a>
            ) : (
              <p>Every changed bar reviewed. Now try the whole phrase.</p>
            ))}
        </>
      )}
      {section && (
        <a
          className="text-link"
          href={pieceUrl(id, section.id, piece.diploma) + '&bar=' + bar}
        >
          Play in context · {compactScore(s) ? '61-key copy' : 'As written'} →
        </a>
      )}
    </>
  );
}

export default function ChangedBars({
  id,
  requested,
  save,
  focus,
}: {
  id: PieceId;
  requested?: number;
  save: Save;
  focus: boolean;
}) {
  const s = useProgressStore();
  const piece = useLesson(id, !!workFor(id));
  const { moved: bars } = useEngraved(id);
  const clock = usePracticeTime();
  const [updated, time] = useState(0);
  const now = Math.max(clock, updated);
  const progress = pieceProgress(piece, pieceAttempts(s.sessions), now);
  const plan = transferPlan(s.settings.transfer, id, bars, now);
  const [bar] = useState(() =>
    requested !== undefined && bars.includes(requested)
      ? requested
      : (plan.next ?? bars[0])
  );
  const active = s.settings.transfer?.active === id;
  const start = pieceUrl(id, undefined, piece.diploma);
  const pin = () => {
    const transfer = remember(store.settings.transfer, id, bars, bar!, {});
    void save({ transfer: { ...transfer, active: active ? undefined : id } });
  };
  return (
    <>
      {progress.attempts.length > 0 && (
        <strong>
          {progress.passed
            ? 'Whole piece passed'
            : progress.ready + ' of ' + progress.own + ' sections passed'}{' '}
          · Progress kept
        </strong>
      )}
      {bar === undefined ? (
        <>
          <h2>Same notes on both pianos</h2>
          <p>This lesson fits on 61 keys. Nothing to recheck.</p>
          <a className="text-link" href={start}>
            Continue {nameOf(id).title} →
          </a>
        </>
      ) : (
        <>
          <div className="bridge-actions">
            <h2>
              {bars.length} changed {bars.length === 1 ? 'bar' : 'bars'}
            </h2>
            {focus && (
              <select
                aria-label="Changed bar"
                value={bar}
                onChange={(e) => {
                  location.hash = rangeUrl(id, Number(e.target.value));
                }}
              >
                {bars.map((b) => (
                  <option key={b} value={b}>
                    Bar {b}
                    {plan.checks[b]?.printed ? ' · ' + plan.checks[b]?.printed : ''}
                    {aspects.every((a) => plan.clear(b, a)) ? ' ✓' : ''}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="bridge-totals">
            {plan.progress.map((p) => (
              <span key={p.aspect}>
                {aspectName[p.aspect]}{' '}
                <strong>
                  {p.count}/{bars.length}
                </strong>
              </span>
            ))}
          </div>
          {!focus ? (
            <a className="action primary" href={rangeUrl(id, bar)}>
              {plan.goal ? 'Try bar ' + bar : 'Review changed bars'} →
            </a>
          ) : (
            <>
              <Bar id={id} bar={bar} plan={plan} time={time} save={save} />
              {(active || plan.goal) && (
                <div className="bridge-actions">
                  <button onClick={pin}>
                    {active
                      ? 'Remove from Practise'
                      : s.settings.transfer?.active
                        ? 'Replace piece in Practise'
                        : 'Add to Practise'}
                  </button>
                  <small>
                    {active
                      ? 'Queued for your next 88-key sessions.'
                      : 'The daily coach can bring back one open check at a time on 88 keys.'}
                  </small>
                </div>
              )}
            </>
          )}
        </>
      )}
      {isOwn(id) && <small>Notes outside A0–C8 still move to a playable octave.</small>}
    </>
  );
}
