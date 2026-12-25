import { useMemo, useRef, useState } from 'react';
import { useEngraved, pageOf } from '../lesson/score.ts';
import { barUrl, studioUrl, workFor } from '../diploma/course.ts';
import { barLabel } from '../song/course/music.ts';
import { artwork, songUrl } from '../song/catalog.ts';
import { trainingUrl, recordUrl } from '../performance/plan.ts';
import { Recordings } from '../musicality/AtPiano.tsx';
import Sheet from '../reading/Sheet.tsx';
import { arrangement } from '../reading/music.ts';
import { store } from '../store/index.ts';
import { link, nameOf, skills, selection, spanOf, studio } from './course.ts';
import {
  adjustment,
  instruments,
  requirement,
  results,
  sources,
  suitable,
  type Progress,
  type Review,
  type Plan,
} from './plan.ts';
import { Feedback, Piano } from './Review.tsx';
import { dateOf, write } from './save.ts';
import Sensors, { Measurements } from './Sensors.tsx';
import type { Profile } from './observe.ts';
import '../reading/reading.css';

function History({ p }: { p: Progress }) {
  if (!p.history.length) return null;
  return (
    <details className="mu-info">
      <summary>My readings · {p.history.length}</summary>
      {p.history.map((r) => (
        <div key={r.ts} className="mu-note">
          <small>
            {dateOf(r.ts)} · {r.mode === 'contrast' ? 'Contrast' : 'Longer phrase'} ·{' '}
            {instruments[r.instrument]}
          </small>
          <b>
            {r.intention} · {results[r.result]}
          </b>
          <p>
            {sources[r.source]} · {r.note}
          </p>
          {r.heard !== undefined && (
            <small>
              Listener heard ·{' '}
              {r.heard === 'unsure' ? 'Hard to tell' : p.topic.readings[r.heard][0]}
            </small>
          )}
          {r.audio && <small>Recorded levels · {r.audio}</small>}
          {r.signals && <Measurements profiles={r.signals} skill={p.topic.skill} />}
        </div>
      ))}
    </details>
  );
}
function Saved({ r, plan }: { r: Review; plan: Plan }) {
  const p = plan.all.find((v) => v.topic.id === r.id)!;
  const project = plan.projects.find((w) => w.work.id === p.topic.song);
  const next =
    project?.ready && !project.done && !project.waiting && !project.rest
      ? project
      : undefined;
  const home = next?.href ?? (plan.next !== p ? plan.url : studio);
  return (
    <>
      <section className="mu-panel ex-cover" style={artwork(p.topic.song)}>
        <span className="mu-label">Saved · {p.status}</span>
        <h1>{r.intention}</h1>
        <p>
          {sources[r.source]} · {r.note}
        </p>
        <p>{adjustment(p)}</p>
        <div className="mu-row">
          {p.retry && !p.rest && (
            <a className="action primary" href={link(p.topic) + '&again=' + r.ts}>
              Try one change
            </a>
          )}
          <a className="action" href={studio}>
            Finish for today
          </a>
        </div>
      </section>
      {!p.rest && home !== studio && (
        <a className="mu-apply" href={home}>
          <span>
            <small>{next ? 'Try the complete work' : 'When you’re ready'}</small>
            <b>{next?.work.name ?? plan.title}</b>
          </span>
          →
        </a>
      )}
      <History p={p} />
    </>
  );
}

export default function Practice({
  progress,
  plan,
  refresh,
}: {
  progress: Progress;
  plan: Plan;
  refresh: (ts: number) => void;
}) {
  const full = useRef<HTMLDialogElement>(null);
  const [initial] = useState(progress);
  const { topic: t, base } = initial;
  const wide = initial.fresh;
  const span = spanOf(t, wide);
  const w = workFor(t.song);
  useEngraved(t.song);
  const score = useMemo(
    () => arrangement(pageOf(t.song, span.from, span.to, t.title)),
    [t, span.from, span.to]
  );
  const [instrument, choose] = useState(
    store.settings.musicality?.expression?.instrument ?? 'fixed'
  );
  const [step, set] = useState<'start' | 'play' | 'review'>('start');
  const [part, change] = useState<0 | 1>(0);
  const [choice, select] = useState<0 | 1 | undefined>();
  const [words, type] = useState('');
  const [signals, measure] = useState<Profile[]>([]);
  const [audio, heard] = useState<string>();
  const [capturing, capture] = useState(false);
  const [measuring, monitor] = useState(false);
  const [saved, keep] = useState<Review>();
  const locked = capturing || measuring;
  const allowed = suitable(t, instrument);
  const reading = t.readings[part];
  const focus = selection(t, wide);
  const cues =
    !allowed && t.id === 'whisper'
      ? [
          'Connect the notes closely. Let the last key go gently before the reply.',
          'Try a little space before the returning note. Keep the beat underneath it.',
        ]
      : t.readings.map((r) => r[1]);
  const go = (value: typeof step) => {
    set(value);
    window.scrollTo(0, 0);
  };
  if (saved) return <Saved r={saved} plan={plan} />;
  if (initial.rest || initial.waiting)
    return (
      <>
        <section className="mu-panel">
          <span className="mu-label">{initial.status}</span>
          <h1>{t.title}</h1>
          <p>{adjustment(initial)}</p>
          <a href={studio} className="text-link">
            Back to the studio →
          </a>
        </section>
        <History p={progress} />
      </>
    );
  const chosen = wide ? base!.choice : choice;
  const intention = wide
    ? base!.intention
    : words.trim() || (chosen !== undefined ? t.readings[chosen][0] : '');
  return (
    <>
      <div className="mu-row mu-between">
        <span className="mu-label">
          {nameOf(t)} · {barLabel(span)} · {skills[t.skill]}
        </span>
        <span
          className="ex-steps"
          aria-label={
            'Step ' + (step === 'start' ? 1 : step === 'play' ? 2 : 3) + ' of 3'
          }
        >
          {['start', 'play', 'review'].map((s, i) => (
            <i key={s} data-on={s === step}>
              {i + 1}
            </i>
          ))}
        </span>
      </div>
      {step === 'start' ? (
        <>
          <section className="mu-panel ex-cover" style={artwork(t.song)}>
            <span className="mu-label">
              {wide ? 'Return · Longer phrase' : 'Prepare · 3–5 min'}
            </span>
            <h1>{wide ? 'Bring it back from memory' : t.title}</h1>
            <p>
              {wide
                ? 'Play the wider passage once with the score. Recall the sound you chose before looking at the coaching notes.'
                : t.isolate}
            </p>
            {!wide && initial.retry && <p>Try this first · {adjustment(initial)}</p>}
            <Piano value={instrument} change={choose} />
            <small>
              {allowed
                ? 'Use your own piano sound. Play at an easy pace.'
                : 'For this check, use ' +
                  requirement(t).toLowerCase() +
                  '. Explore the idea now.'}
            </small>
            <button className="primary" onClick={() => go('play')}>
              {wide ? 'Open the longer phrase' : 'Try two readings'} →
            </button>
          </section>
          {!wide && (
            <>
              <div className="ex-duet">
                {t.readings.map(([title], i) => (
                  <div className="mu-panel" key={title}>
                    <span className="mu-label">Take {i ? 'B' : 'A'}</span>
                    <h3>{title}</h3>
                    <p>{cues[i]}</p>
                  </div>
                ))}
              </div>
              <details className="mu-info">
                <summary>Still learning these notes?</summary>
                <p>
                  Get comfortable with the notes first. Then listen for just one change at
                  a time.
                </p>
                <div className="mu-row">
                  <a className="text-link" href={w ? barUrl(w, t.from) : songUrl(t.song)}>
                    Learn the piece →
                  </a>
                  <a className="text-link" href={trainingUrl(focus, 'repair')}>
                    Practise these bars →
                  </a>
                </div>
              </details>
            </>
          )}
          {wide && (
            <small>Keep your notes closed until you’ve played the longer phrase.</small>
          )}
          <History p={progress} />
        </>
      ) : (
        <>
          {step === 'play' && (
            <>
              <section className="mu-panel ex-play">
                <span className="mu-label">
                  {wide
                    ? 'One take · No prompts'
                    : part
                      ? 'Take B · Change one thing'
                      : 'Take A · First reading'}
                </span>
                <h2>{wide ? 'Play through once' : reading[0]}</h2>
                <p>
                  {wide
                    ? 'Play from the first bar shown to the end. Keep going through slips.'
                    : cues[part]}
                </p>
                <button className="text-link" onClick={() => full.current?.showModal()}>
                  Fit score to screen ↗
                </button>
                <dialog ref={full} className="ex-focus" aria-label="Passage view">
                  <div className="mu-row mu-between">
                    <b>
                      {nameOf(t)} · {barLabel(span)}
                      {!wide && ' · ' + reading[0]}
                    </b>
                    <button onClick={() => full.current?.close()}>Close score</button>
                  </div>
                  <Sheet score={score} bar={0} whole />
                </dialog>
                <div className="ex-page">
                  <Sheet score={score} bar={0} whole />
                </div>
                <div className="mu-row">
                  {!wide && part === 1 && (
                    <button disabled={locked} onClick={() => change(0)}>
                      Back to A
                    </button>
                  )}
                  <button
                    className="primary"
                    disabled={locked}
                    onClick={() => {
                      if (!wide && part === 0) {
                        change(1);
                        window.scrollTo(0, 0);
                      } else go('review');
                    }}
                  >
                    {wide
                      ? 'I played the phrase'
                      : part
                        ? 'Compare my readings'
                        : 'I played A · Try B'}{' '}
                    →
                  </button>
                  {!wide && part === 0 && (
                    <button
                      className="text-link"
                      disabled={locked}
                      onClick={() => {
                        measure([]);
                        heard(undefined);
                        go('start');
                      }}
                    >
                      Change setup
                    </button>
                  )}
                </div>
              </section>
            </>
          )}
          {step === 'review' && (
            <section className="mu-panel">
              <span className="mu-label">
                {wide ? 'Your earlier intention' : 'Listen back · Choose a reading'}
              </span>
              <h2>{wide ? intention : 'Which sound do you want to keep?'}</h2>
              {wide ? (
                <>
                  <p>{t.carry}</p>
                  <p>First observation · {base!.note}</p>
                </>
              ) : (
                <>
                  <div className="mu-row">
                    {t.readings.map(([name], i) => (
                      <button
                        key={name}
                        aria-pressed={chosen === i}
                        onClick={() => {
                          if (chosen !== i) type('');
                          select(i === 0 ? 0 : 1);
                        }}
                      >
                        {i ? 'B' : 'A'} · {name}
                      </button>
                    ))}
                  </div>
                  {choice !== undefined && (
                    <label className="mu-stack">
                      In your own words · optional
                      <input
                        type="text"
                        maxLength={100}
                        placeholder={t.readings[choice][0]}
                        value={words}
                        onChange={(e) => type(e.target.value)}
                      />
                    </label>
                  )}
                </>
              )}
              <button className="text-link" disabled={locked} onClick={() => go('play')}>
                ← Back to the score
              </button>
            </section>
          )}
          <details
            className="mu-info ex-tools"
            onToggle={(e) => {
              if (locked) e.currentTarget.open = true;
            }}
          >
            <summary>Record and listen · Optional</summary>
            <Recordings
              blocked={measuring}
              single={wide}
              stopModel={() => {}}
              busy={capture}
              onSummary={heard}
            />
          </details>
          <details
            className="mu-info ex-tools"
            onToggle={(e) => {
              if (locked) e.currentTarget.open = true;
            }}
          >
            <summary>Measure with MIDI · Optional</summary>
            <Sensors
              score={score}
              skill={t.skill}
              single={wide}
              profiles={signals}
              save={measure}
              busy={monitor}
              blocked={capturing}
            />
          </details>
          {chosen !== undefined && (
            <div className="ex-observation" hidden={step !== 'review'}>
              <small>
                Save your observation and any available measurements. Download audio first
                if you want to keep it.
              </small>
              <Feedback
                key={chosen + '-' + (intention === t.readings[chosen][0])}
                readings={
                  intention === t.readings[chosen][0]
                    ? { words: t.readings.map((r) => r[0]), chosen }
                    : undefined
                }
                blocked={locked || step !== 'review'}
                instrument={instrument}
                allowed={allowed}
                question={t.question}
                action="Save my reading"
                complete={
                  wide
                    ? 'I played the longer phrase before checking my intention.'
                    : 'I played both readings on this instrument.'
                }
                save={async (r) => {
                  const state = store.settings.musicality?.expression;
                  const review: Review = {
                    ...r,
                    id: t.id,
                    choice: chosen,
                    intention,
                    mode: wide ? 'return' : 'contrast',
                    origin: wide ? base!.ts : undefined,
                    signals: signals.length ? signals : undefined,
                    audio,
                  };
                  await write({
                    instrument,
                    reviews: [review, ...(state?.reviews ?? [])],
                  });
                  keep(review);
                  refresh(r.ts);
                  window.scrollTo(0, 0);
                }}
              />
            </div>
          )}
          {step === 'review' && (
            <details className="mu-info">
              <summary>Take this into the piece</summary>
              <p>{t.carry}</p>
              <p>{t.repair}</p>
              <div className="mu-row">
                <a href={recordUrl(focus)} className="text-link">
                  Record in portfolio →
                </a>
                {w && (
                  <a className="text-link" href={studioUrl(w.id) + '&step=shape'}>
                    Diploma studio →
                  </a>
                )}
              </div>
            </details>
          )}
        </>
      )}
    </>
  );
}
