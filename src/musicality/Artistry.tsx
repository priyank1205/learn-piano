import { compactScore } from '../keyboard/range.ts';
import { useMemo, useState, useRef } from 'react';
import { useProgressStore, store } from '../store/index.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import Icon from '../Icon.tsx';
import { History, Reflection, Steps, StudioHeader } from '../coaching/Studio.tsx';
import type { Check } from '../coaching/review.ts';
import { piece, artwork } from '../song/catalog.ts';
import { barLabel } from '../song/course/music.ts';
import {
  artistry,
  artPlan,
  artUrl,
  colours,
  styleLinks,
  type ArtReview,
  type Shape,
} from './artistry.ts';
import { axes, levers, difference, describe, interpret } from './interpretation.ts';
import { byId, url } from './course.ts';
import { useSound } from './useSound.ts';
import Concert from './Concert.tsx';
import { Recordings } from './AtPiano.tsx';
import './artistry.css';

const hints = {
  line: 'Choose which hand the listener should follow. Play that part on its own once.',
  touch: 'Listen to the silence between notes. Try this dry to hear releases clearly.',
  time: 'Give and recover makes room near your high point, then returns to the pulse.',
  ring: 'The model extends the sound until a clearing point. Listen for the old harmony underneath the new one.',
  peak: 'Choose where the phrase should feel strongest. Save a little sound for the approach.',
};
function Roll({
  reading,
  position,
  choose,
  peak,
}: {
  reading: ReturnType<typeof interpret>;
  position: number;
  choose?: (bar: number) => void;
  peak: number;
}) {
  const { span, bars, clip } = reading;
  const high = Math.max(...clip.map((n) => n.pitch)),
    low = Math.min(...clip.map((n) => n.pitch));
  const x = (s: number) => (s / span) * 720;
  return (
    <div className="art-score">
      <svg
        viewBox="0 0 720 86"
        preserveAspectRatio="none"
        role="img"
        aria-label="Piano roll. Higher dots are higher notes. Brighter notes sound stronger. Width shows duration."
      >
        {bars.map((b) => (
          <line key={b.bar} x1={x(b.at)} x2={x(b.at)} y2={86} stroke="#ffffff26" />
        ))}
        {clip.map((n, i) => (
          <rect
            key={i}
            x={x(n.at)}
            y={75 - ((n.pitch - low) * 67) / (high - low || 1)}
            height={5.5}
            rx={2.75}
            width={Math.max(3, x(n.duration) - 1.5)}
            fill={
              position >= n.at && position < n.at + n.duration
                ? '#fff'
                : n.upper
                  ? '#ffd1a3'
                  : '#9ddfdc'
            }
            opacity={
              position >= n.at && position < n.at + n.duration ? 1 : 0.14 + n.gain * 0.86
            }
          />
        ))}
        {position >= 0 && (
          <path d={'M' + x(position) + ' 0v86'} stroke="white" strokeWidth={1.6} />
        )}
      </svg>
      <div>
        {bars.map((b) => {
          const active = position >= b.at && position < b.end;
          const style = { width: ((b.end - b.at) * 100) / span + '%' };
          return choose ? (
            <button
              key={b.bar}
              style={style}
              data-playing={active}
              aria-label={'Peak in bar ' + b.bar}
              aria-pressed={b.bar === peak}
              onClick={() => choose(b.bar)}
            >
              {b.bar}
            </button>
          ) : (
            <span key={b.bar} style={style} data-playing={active}>
              {b.bar}
            </span>
          );
        })}
      </div>
    </div>
  );
}

type Model = 'A' | 'B' | 'mine';
function PlayButton({
  id,
  text,
  primary,
  disabled,
  play,
  seen,
  track,
}: {
  id: Model;
  text: string;
  primary?: boolean;
  disabled: boolean;
  play: (id: Model) => void;
  seen: string[];
  track?: string;
}) {
  return (
    <button
      className={primary ? 'primary' : ''}
      disabled={disabled}
      onClick={() => play(id)}
    >
      <Icon name={track === id ? 'pause' : 'play'} size={16} />
      {track === id ? 'Stop' : text}
      {seen.includes(id) && <Icon name="check" size={14} />}
    </button>
  );
}
export default function Artistry({ query }: { query: URLSearchParams }) {
  const { settings } = useProgressStore();
  const time = usePracticeTime();
  const [updated, refresh] = useState(0);
  const state = settings.musicality?.artistry;
  const plan = artPlan(state, Math.max(time, updated));
  const [topic] = useState(
    () => artistry.find((l) => l.id === query.get('artistry')) ?? plan.next.topic
  );
  const current = plan.progress.find((p) => p.topic === topic)!;
  const draft = state?.drafts?.[topic.id];
  const [step, setStep] = useState(
    query.has('perform') || (draft && draft.ts > (current.last?.ts ?? 0)) ? 2 : 0
  );
  const [shape, change] = useState<Shape>(draft?.shape ?? topic.a);
  const [intention, aim] = useState(draft?.intention ?? '');
  const [slow, slowDown] = useState(false);
  const [axis, focus] = useState<keyof Shape>(difference(topic).axis);
  const [source, select] = useState<Check['source']>('self');
  const [note, write] = useState('');
  const [busy, wait] = useState(false);
  const [mic, recording] = useState(false);
  const [error, fail] = useState('');
  const [saved, finish] = useState<ArtReview>();
  const [seen, heard] = useState<string[]>([]);
  const [reading, setReading] = useState<'A' | 'B'>('A');
  const container = useRef<HTMLDivElement>(null);
  const sound = useSound();
  const compact = compactScore(settings);
  const examples = useMemo(
    () => ({
      A: interpret(topic, topic.a, slow, compact),
      B: interpret(topic, topic.b, slow, compact),
      mine: interpret(topic, shape, slow, compact),
    }),
    [topic, shape, slow, compact]
  );
  const detail = difference(topic);
  const selection =
    step === 0
      ? reading
      : step === 1 && sound.track === 'A'
        ? 'A'
        : step === 1 && sound.track === 'B'
          ? 'B'
          : 'mine';
  const music = examples[selection];
  const score = piece(topic.song);
  const [label, link] = styleLinks[topic.group]!;
  const prep = byId(topic.prep)!;
  function silence() {
    sound.stop();
    container.current?.querySelectorAll('audio').forEach((el) => el.pause());
  }
  function go(i: number) {
    silence();
    setStep(i);
    fail('');
    window.scrollTo(0, 0);
  }
  function play(id: 'A' | 'B' | 'mine') {
    container.current?.querySelectorAll('audio').forEach((el) => el.pause());
    if (id !== 'mine') setReading(id);
    void sound.play(id, examples[id].clip, () =>
      heard((previous) => (previous.includes(id) ? previous : [...previous, id]))
    );
  }
  function choose(s: Shape) {
    silence();
    change(s);
  }
  async function save(clear?: boolean) {
    if (busy || mic) return;
    silence();
    wait(true);
    fail('');
    const old = store.settings.musicality;
    const art = old?.artistry;
    const ts = Date.now();
    const idea = { ts, shape, intention: intention.trim() };
    const review =
      clear === undefined
        ? undefined
        : { ...idea, id: topic.id, clear, source, note: note.trim() };
    try {
      await store.writeSettings({
        musicality: {
          ...old,
          artistry: {
            ...art,
            drafts: { ...art?.drafts, [topic.id]: idea },
            reviews: review ? [review, ...(art?.reviews ?? [])] : art?.reviews,
          },
        },
      });
      refresh(ts);
      if (review) {
        finish(review);
        go(3);
      } else go(2);
    } catch {
      fail('Couldn’t save your reading. Your changes are still here. Try again.');
    } finally {
      wait(false);
    }
  }
  const player = {
    disabled: busy || sound.busy || mic,
    track: sound.track,
    play,
    seen: step === 0 ? seen : [],
  };
  const next = plan.next.topic;
  return (
    <section className="mu coach coach-art" ref={container}>
      <StudioHeader
        title="Concert artistry"
        parent="Musicality"
        back="#/musicality"
        topic={topic}
        progress={plan.progress}
        count={plan.count}
        href={artUrl}
      />
      {saved && (
        <a href="#/musicality?expression" className="mu-apply">
          <span>
            <b>Expressive mastery</b>
            <small>Carry one sound into a longer performance.</small>
          </span>
          →
        </a>
      )}
      {!saved && (
        <Steps
          labels={['Listen', 'Shape', 'Perform']}
          index={step}
          back={busy || mic ? undefined : go}
        />
      )}
      <section className="coach-panel art-page" style={artwork(topic.song)}>
        <div className="coach-copy">
          <small>
            {score.composer} · {score.title} · {barLabel(topic)}
          </small>
          <h2>
            {saved
              ? saved.clear
                ? 'Keep this reading'
                : 'One change for next time'
              : topic.title}
          </h2>
          {step === 0 && (
            <>
              <p>{topic.score}</p>
              <p className="coach-callout">{topic.listen}</p>
              {current.last && !current.last.clear && (
                <small>Last time · {current.last.note || topic.repair}</small>
              )}
            </>
          )}
          {step === 1 && <p>{topic.style}</p>}
          {step === 2 && (
            <>
              <p>{topic.tryIt}</p>
              <div className="coach-callout">
                {intention && <strong>{intention}</strong>}
                <p>{describe(shape)}</p>
              </div>
            </>
          )}
          {saved && (
            <>
              <p>
                {saved.clear
                  ? 'Play the passage again on a different day. Ask a listener what stood out before telling them your intention.'
                  : topic.repair}
              </p>
              {saved.note && <p className="coach-callout">{saved.note}</p>}
              <div className="coach-actions">
                {saved.clear && next !== topic ? (
                  <a href={artUrl(next.id)} className="action primary">
                    Next · {next.title}
                    <Icon name="arrow" size={15} />
                  </a>
                ) : (
                  <button
                    className="primary"
                    onClick={() => {
                      finish(undefined);
                      write('');
                      go(1);
                    }}
                  >
                    Refine my reading
                  </button>
                )}
                <PlayButton {...player} id="mine" text="Replay my reading" />
              </div>
              <small>
                Saved on this device
                {saved.clear
                  ? ' · ' +
                    current.days +
                    (current.days === 1 ? ' day' : ' days') +
                    ' marked clear'
                  : ' · Ready to revisit'}
              </small>
            </>
          )}
        </div>
        {!saved && step < 2 && (
          <>
            <div className="art-player">
              <div className="coach-line">
                <small>
                  {step === 0
                    ? 'Same notes · ' + detail.name
                    : 'Choose the bar with the high point'}
                </small>
                <button
                  className="quiet"
                  aria-label={slow ? 'Return to practice tempo' : 'Play slower'}
                  aria-pressed={slow}
                  onClick={() => {
                    silence();
                    slowDown(!slow);
                  }}
                >
                  {slow ? 'Slower' : 'Practice tempo'} · {music.bpm} bpm
                </button>
              </div>
              <Roll
                reading={music}
                position={
                  sound.track && ['mine', 'A', 'B'].includes(sound.track)
                    ? sound.position
                    : -1
                }
                peak={shape.peak}
                choose={step === 1 ? (peak) => choose({ ...shape, peak }) : undefined}
              />
              <div className="coach-actions">
                {step === 1 && (
                  <PlayButton {...player} id="mine" primary text="Hear mine" />
                )}
                <PlayButton
                  {...player}
                  id="A"
                  primary={step === 0 && reading === 'A'}
                  text={step === 0 ? 'A · ' + detail.a : 'Model A'}
                />
                <PlayButton
                  {...player}
                  id="B"
                  primary={step === 0 && reading === 'B'}
                  text={step === 0 ? 'B · ' + detail.b : 'Model B'}
                />
              </div>
              {music.adapted && <small>Adapted to 61 keys</small>}
            </div>
            {step === 0 ? (
              <div className="coach-actions">
                <button
                  className="primary"
                  onClick={() => {
                    if (!draft) choose(reading === 'B' ? topic.b : topic.a);
                    go(1);
                  }}
                >
                  {draft ? 'Edit my reading' : 'Shape my reading'}{' '}
                  <Icon name="arrow" size={15} />
                </button>
                <small>Two possible readings. Choose what you want to communicate.</small>
              </div>
            ) : (
              <>
                <div className="art-workbench">
                  <div className="coach-actions">
                    {axes.map((k) => (
                      <button key={k} aria-pressed={axis === k} onClick={() => focus(k)}>
                        {levers[k]}
                        <small>{colours[k][shape[k]]}</small>
                      </button>
                    ))}
                  </div>
                  <p>{hints[axis]}</p>
                  {axis !== 'peak' && (
                    <div className="coach-actions">
                      {colours[axis].map((v, i) => (
                        <button
                          key={v}
                          aria-pressed={shape[axis] === i}
                          onClick={() => choose({ ...shape, [axis]: i })}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="coach-actions">
                    <button className="quiet" onClick={() => choose(topic.a)}>
                      Use A
                    </button>
                    <button className="quiet" onClick={() => choose(topic.b)}>
                      Use B
                    </button>
                    {draft && (
                      <button
                        className="quiet"
                        onClick={() => {
                          choose(draft.shape);
                          aim(draft.intention);
                        }}
                      >
                        Restore saved
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="text"
                  value={intention}
                  maxLength={150}
                  aria-label="My musical intention"
                  placeholder="What should a listener hear? (optional)"
                  onChange={(e) => aim(e.target.value)}
                />
                <div className="coach-actions">
                  <button className="primary" disabled={busy} onClick={() => void save()}>
                    Save & perform <Icon name="arrow" size={15} />
                  </button>
                  <small>Playback models touch and sustain.</small>
                </div>
              </>
            )}
          </>
        )}
        {step === 2 && (
          <div className="coach-actions">
            <PlayButton {...player} id="mine" primary text="Hear my reading" />
            <a href={'#/portfolio?artistry=' + topic.id} className="text-link">
              Record with MIDI <Icon name="arrow" size={15} />
            </a>
          </div>
        )}
        {sound.error && <p role="alert">{sound.error}</p>}
      </section>
      <div hidden={step < 2}>
        <details
          className="coach-info art-recordings"
          onToggle={(e) => {
            if (e.currentTarget.open) sound.stop();
            else if (mic) e.currentTarget.open = true;
            else silence();
          }}
        >
          <summary>Compare two audio takes · Optional</summary>
          <Recordings busy={recording} stopModel={sound.stop} />
        </details>
      </div>
      {step === 2 && (
        <section className="coach-panel">
          <small>After you play · Ask yourself or a listener</small>
          <h3>{topic.question}</h3>
          <Reflection
            source={source}
            select={select}
            note={note}
            edit={write}
            placeholder="One thing you heard (optional)"
            listener
          />
          <div className="coach-actions">
            <button
              className="primary"
              disabled={busy || mic}
              onClick={() => void save(true)}
            >
              It came through
            </button>
            <button disabled={busy || mic} onClick={() => void save(false)}>
              Needs work
            </button>
          </div>
          <small>
            Feedback is personal. MIDI captures notes and timing here. Use audio for
            touch, balance and real pedal.
          </small>
        </section>
      )}
      {error && <p role="alert">{error}</p>}
      {step >= 2 && (
        <Concert lesson={topic} sound={sound} busy={mic || busy} silence={silence} />
      )}
      <details className="coach-info">
        <summary>Style notes · {topic.group}</summary>
        <p>{topic.style}</p>
        <p>
          These are listening experiments. Check articulation, dynamics and pedal marks
          against your edition. The app numbers bars in playing order.
        </p>
        <p>
          <a href={link} target="_blank" rel="noreferrer">
            {label}
          </a>
        </p>
        <p>
          <a className="text-link" href={url(prep)}>
            Practise one skill · {prep.title}
            <Icon name="arrow" size={15} />
          </a>
        </p>
      </details>
      <History
        history={current.history}
        action={(r) => (
          <div className="coach-actions">
            <button
              disabled={busy || mic || sound.busy}
              onClick={() => {
                const id = 'history-' + r.ts;
                silence();
                if (sound.track !== id)
                  void sound.play(id, interpret(topic, r.shape, slow, compact).clip);
              }}
            >
              <Icon name="sound" size={15} />
              {sound.track === 'history-' + r.ts ? 'Stop' : 'Hear this reading'}
            </button>
            <button
              disabled={busy || mic}
              onClick={() => {
                change(r.shape);
                aim(r.intention);
                finish(undefined);
                write('');
                go(1);
              }}
            >
              Use as starting point
            </button>
          </div>
        )}
        detail={(r) => (r.intention ? r.intention + ' · ' : '') + describe(r.shape)}
      />
    </section>
  );
}
