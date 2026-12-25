import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { store, useProgressStore } from '../store/index.ts';
import Icon from '../Icon.tsx';
import { names } from '../curriculum/patterns.ts';
import { guide, url, type Lesson } from './course.ts';
import { reading, short } from './music.ts';
import { useSound } from './useSound.ts';
import type { PianoNote } from './plan.ts';

import { compareSound, summary } from '../performance/sound.ts';
import { useAnalysis } from '../performance/useAnalysis.ts';
import Listening from '../performance/Listening.tsx';
import { noteNameOf } from '../theory.ts';
export function Recordings({
  pair,
  stopModel,
  busy,
  onSummary,
  renderTrack,
  single = false,
  blocked = false,
}: {
  pair?: number[];
  stopModel: () => void;
  busy: (v: boolean) => void;
  onSummary?: (description?: string) => void;
  renderTrack?: (file: Blob, discard: () => void, seconds?: number) => React.ReactNode;
  single?: boolean;
  blocked?: boolean;
}) {
  const [files, set] = useState<Blob[]>([]);
  const a = useAnalysis(
    renderTrack && files[0] instanceof File ? undefined : files[0],
    pair
  );
  const b = useAnalysis(files[1], pair);
  const comparison = compareSound(a?.result, b?.result, !!pair);
  const description =
    single && a?.result && !a.result.clipped && !a.truncated
      ? summary(a.result)
      : !a?.truncated && !b?.truncated
        ? comparison
        : undefined;
  useEffect(() => {
    onSummary?.(description);
  }, [description, onSummary]);
  const [active, recording] = useState<'asking' | 'live'>();
  const [error, fail] = useState('');
  const token = useRef({ id: 0 });
  const mic = useRef<MediaRecorder | null>(null);
  const limit = useRef<number | undefined>(undefined);
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    busy(!!active);
  }, [active, busy]);
  function release() {
    window.clearTimeout(limit.current);
    const current = mic.current;
    if (current && current.state !== 'inactive') current.stop();
    current?.stream.getTracks().forEach((t) => t.stop());
    mic.current = null;
  }
  function cancel() {
    token.current.id++;
    release();
    recording(undefined);
  }
  const freeze = useEffectEvent(cancel);
  useEffect(() => {
    const key = token.current;
    const hide = () => {
      if (document.hidden) freeze();
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      key.id++;
      release();
    };
  }, []);
  function silence(except?: HTMLAudioElement) {
    stopModel();
    container.current?.querySelectorAll('audio').forEach((a) => {
      if (a !== except) a.pause();
    });
  }
  async function start() {
    if (blocked || active || files.length >= (single ? 1 : 2)) return;
    const id = ++token.current.id;
    silence();
    fail('');
    recording('asking');
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          autoGainControl: false,
          noiseSuppression: false,
        },
        video: false,
      });
      if (token.current.id !== id) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.onstop = () => {
        if (token.current.id !== id) return;
        release();
        recording(undefined);
        if (chunks.length)
          set((old) => [...old, new Blob(chunks, { type: recorder.mimeType })]);
        else fail('No sound was recorded. Try again or open a recording.');
      };
      recorder.onerror = () => {
        if (token.current.id === id) {
          cancel();
          fail('The recording stopped. Try again.');
        }
      };
      mic.current = recorder;
      recorder.start();
      recording('live');
      limit.current = window.setTimeout(() => {
        if (token.current.id === id) release();
      }, 45000);
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      if (token.current.id === id) {
        cancel();
        fail('The microphone is unavailable. Open an audio file or listen at the piano.');
      }
    }
  }
  if (renderTrack && files[0]) return renderTrack(files[0], () => set([]), a?.seconds);
  return (
    <div className="mu-stack" ref={container}>
      <div className="mu-row mu-between">
        <strong>
          {renderTrack
            ? 'Record the other part'
            : single
              ? 'Hear your phrase'
              : 'Compare two performances'}
        </strong>
        <small>Optional · Up to 45 seconds per take</small>
      </div>
      <p>
        {renderTrack
          ? 'Play it yourself or ask a partner for permission to record. Leave a count-in before the first note.'
          : single
            ? 'Play the longer phrase once, then listen through before reading the feedback.'
            : 'Use the same piano and microphone position. Record a first try, change one thing, then record again.'}
      </p>
      <small>
        Recording starts only when you choose Record and allow microphone access. Audio
        stays in this tab. Download it before leaving to keep it.
      </small>
      {pair && (
        <p>
          For a balance check, play just {pair.map((p) => noteNameOf(p)).join(' and ')}{' '}
          together. Hold for one second. Bring out the top note on your second try.
        </p>
      )}
      {files.map((file, i) => (
        <div className="mu-stack" key={i}>
          <Clip
            file={file}
            index={i}
            active={!!active}
            stop={silence}
            discard={() => set((old) => old.filter((_, j) => j !== i))}
          />
          <Listening report={i ? b : a} pair={pair} />
        </div>
      ))}
      {comparison && (
        <div className="train-comparison" role="status">
          <strong>A & B</strong>
          <p>{comparison}</p>
        </div>
      )}
      {active ? (
        <div className="mu-row">
          <strong role="status">
            {active === 'live' ? '● Recording…' : 'Waiting for microphone…'}
          </strong>
          {active === 'live' && (
            <button className="primary" onClick={release}>
              Stop recording
            </button>
          )}
          <button onClick={cancel}>Cancel</button>
        </div>
      ) : (
        files.length < (single ? 1 : 2) && (
          <div className="mu-row">
            <button disabled={blocked} onClick={() => void start()}>
              <Icon name="waveform" />{' '}
              {renderTrack ? 'Record part' : files.length ? 'Record B' : 'Record A'}
            </button>
            <label className="mu-upload action">
              Open audio file
              <input
                aria-label="Open audio file"
                type="file"
                accept="audio/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    silence();
                    fail('');
                    set((old) => [...old, f]);
                    e.target.value = '';
                  }
                }}
              />
            </label>
          </div>
        )
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
function Clip({
  file,
  index,
  stop,
  discard,
  active,
}: {
  file: Blob;
  index: number;
  stop: (except: HTMLAudioElement) => void;
  discard: () => void;
  active: boolean;
}) {
  const player = useRef<HTMLAudioElement>(null);
  const link = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const address = URL.createObjectURL(file);
    if (player.current) player.current.src = address;
    if (link.current) link.current.href = address;
    return () => URL.revokeObjectURL(address);
  }, [file]);
  const [error, fail] = useState(false);
  const slot = index ? 'B' : 'A';
  return (
    <div className="mu-row">
      <b>{slot}</b>
      <audio
        controls
        aria-label={'Take ' + slot}
        ref={player}
        onLoadedMetadata={() => fail(false)}
        onError={() => fail(true)}
        onPlay={(e) => {
          const a = e.currentTarget;
          if (active) {
            a.pause();
            return;
          }
          if (!a.paused) stop(a);
        }}
      />
      {error && <small>Can’t play this format.</small>}
      {!(file instanceof File) && (
        <a
          className="text-link"
          ref={link}
          download={'Piano-' + slot + (file.type.includes('mp4') ? '.m4a' : '.webm')}
        >
          Download {slot}
        </a>
      )}
      <button disabled={active} onClick={discard}>
        Remove {slot}
      </button>
    </div>
  );
}
export default function AtPiano({
  l,
  days,
  refresh,
}: {
  l: Lesson;
  days: number;
  refresh: (ts: number) => void;
}) {
  const { settings } = useProgressStore();
  const sound = useSound();
  const chord = l.music.steps.find((s) => s.keys.length > 1)?.keys;
  const pair =
    l.skill === 'Voicing' && chord && Math.max(...chord) - Math.min(...chord) < 12
      ? [Math.min(...chord), Math.max(...chord)]
      : undefined;
  const wrap = useRef<HTMLDivElement>(null);
  const [capturing, capture] = useState(false);
  const [source, choose] = useState<PianoNote['source']>('self');
  const [text, type] = useState('');
  const [clear, mark] = useState(false);
  const [message, tell] = useState('');
  const [busy, wait] = useState(false);
  const history = (settings.musicality?.reviews ?? []).filter((n) => n.id === l.id);
  async function log() {
    if (!text.trim() || busy) return;
    wait(true);
    tell('');
    const note: PianoNote = {
      id: l.id,
      ts: Date.now(),
      source,
      text: text.trim(),
      clear,
    };
    try {
      const s = store.settings.musicality;
      await store.writeSettings({
        musicality: { ...s, reviews: [note, ...(s?.reviews ?? [])] },
      });
      type('');
      refresh(note.ts);
      tell('Piano note saved on this device.');
      mark(false);
    } catch {
      tell('Couldn’t save your note. Try again.');
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <section className="mu-panel">
        <span className="mu-label">{l.skill} · Piano practice</span>
        <h2>{l.title}</h2>
        <p>{l.action}</p>
        <div className="mu-sequence">
          {l.music.steps.map((s, i) => (
            <span key={i}>
              {names(s.keys, l.music)}
              <small>{short(l, l.target[i]!)}</small>
            </span>
          ))}
        </div>
        <div className="mu-row">
          <button
            className="primary"
            disabled={sound.busy || capturing}
            onClick={() => {
              wrap.current?.querySelectorAll('audio').forEach((a) => a.pause());
              void sound.play('model', reading(l, l.target));
            }}
          >
            <Icon name="sound" />
            {sound.track ? 'Stop' : 'Hear model'}
          </button>
          <a href={url(l)} className="text-link">
            Back to the study <Icon name="arrow" />
          </a>
        </div>
        <small>{guide[l.skill]}</small>
        {sound.error && <p role="alert">{sound.error}</p>}
      </section>
      <section ref={wrap} className="mu-panel">
        <Recordings pair={pair} stopModel={sound.stop} busy={capture} />
      </section>
      <section className="mu-panel">
        <span className="mu-label">Your piano notes</span>
        {history.length > 0 && (
          <small>
            {days} {days === 1 ? 'day' : 'days'} marked clear ·{' '}
            {history[0]?.clear
              ? days > 1
                ? 'Try this in a full phrase with a listener.'
                : 'Return another day to check consistency.'
              : 'Try one change from your latest note.'}
          </small>
        )}
        <h3>{l.listen}</h3>
        <p>
          Log a real piano attempt after playing. Use the sound estimates as clues. You
          decide what came through.
        </p>
        <div className="mu-row">
          <label>
            Feedback from{' '}
            <select
              value={source}
              onChange={(e) => choose(e.target.value as PianoNote['source'])}
            >
              <option value="self">Me</option>
              <option value="teacher">Teacher</option>
              <option value="listener">Listener</option>
            </select>
          </label>
          <button aria-pressed={!clear} onClick={() => mark(false)}>
            Needs practice
          </button>
          <button aria-pressed={clear} onClick={() => mark(true)}>
            Came through
          </button>
        </div>
        <textarea
          maxLength={420}
          value={text}
          aria-label="Piano feedback"
          placeholder="What did you hear? What will you try next?"
          onChange={(e) => type(e.target.value)}
        />
        <div className="mu-row">
          <button
            className="primary"
            disabled={!text.trim() || busy}
            onClick={() => void log()}
          >
            Save piano note
          </button>
          <small role="status">{message}</small>
        </div>
        {history.map((n) => (
          <div key={n.ts} className="mu-note">
            <small>
              {new Date(n.ts).toLocaleDateString()} · {n.source} ·{' '}
              {n.clear ? 'Came through' : 'Needs practice'}
            </small>
            <p>{n.text}</p>
          </div>
        ))}
      </section>
    </>
  );
}
