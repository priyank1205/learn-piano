import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { audio, session } from '../audio/index.ts';
import { Rehearsal, type Take } from '../daily/music.ts';
import { midi } from '../midi.ts';
import type { KeyInput } from '../first/Instrument.tsx';
import { useAudition } from '../song/useAudition.ts';
import Icon from '../Icon.tsx';
import Keyboard from './Keyboard.tsx';

function stamp(seconds: number) {
  const tenths = Math.round(seconds * 10);
  return (
    Math.floor(tenths / 600) + ':' + ((tenths % 600) / 10).toFixed(1).padStart(4, '0')
  );
}

function Recording({ file }: { file: File }) {
  const player = useRef<HTMLAudioElement>(null);
  const record = useRef<Rehearsal | null>(null);
  const [preview, setPreview] = useState(!midi.connectedInput);
  const [length, duration] = useState(0);
  const [position, locate] = useState(0);
  const [start, from] = useState(0);
  const [end, to] = useState(0);
  const [rate, speed] = useState(1);
  const [loop, repeat] = useState(true);
  const [playing, play] = useState(false);
  const [recording, capture] = useState(false);
  const [take, save] = useState<Take>();
  const [until, compare] = useState(0);
  const [error, fail] = useState('');
  const { prepare, busy, stop, issue } = useAudition();
  function silence() {
    player.current?.pause();
    play(false);
    stop();
    compare(0);
    const hand = record.current;
    if (hand) {
      hand.releaseAll(performance.now());
      const attempt = hand.take();
      if (attempt.notes.length) save(attempt);
      else fail('No keys heard. Start another take when you’re ready.');
      record.current = null;
      capture(false);
    }
  }
  const interrupt = useEffectEvent(silence);
  useEffect(() => {
    const el = player.current!;
    const url = URL.createObjectURL(file);
    el.src = url;
    el.preservesPitch = true;
    const before = audio.mode;
    session.setMode('dry');
    const hidden = () => {
      if (document.hidden) interrupt();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') interrupt();
    };
    const off = midi.onDisconnect(() => interrupt());
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('keydown', esc);
    return () => {
      off();
      el.pause();
      el.removeAttribute('src');
      URL.revokeObjectURL(url);
      session.panic();
      session.setMode(before);
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('keydown', esc);
    };
  }, [file]);
  useEffect(() => {
    if (!playing) return;
    const el = player.current!;
    let frame = 0;
    function sync() {
      // Follow the media element's own clock. The piano and recording
      // stay independent, and no recording enters the MIDI grader.
      if (el.currentTime >= end || el.ended) {
        if (!loop) {
          el.pause();
          locate(end);
          play(false);
          return;
        }
        el.currentTime = start;
        if (el.paused) void el.play().catch(() => play(false));
      }
      locate(el.currentTime);
      frame = requestAnimationFrame(sync);
    }
    frame = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(frame);
  }, [playing, start, end, loop]);
  useEffect(() => {
    if (!until) return;
    const t = window.setTimeout(() => compare(0), Math.max(0, until - performance.now()));
    return () => window.clearTimeout(t);
  }, [until]);
  async function listen() {
    silence();
    fail('');
    if (playing) return;
    const el = player.current!;
    el.currentTime = start;
    el.playbackRate = rate;
    play(true);
    try {
      await el.play();
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      fail('Couldn’t play this file. Try another audio format.');
      play(false);
    }
  }
  async function begin() {
    fail('');
    silence();
    if (recording || !(await prepare(preview))) return;
    record.current = new Rehearsal();
    capture(true);
  }
  async function mine() {
    silence();
    if (!take || until || !(await prepare(true))) return;
    const result = session.playClip(take.notes);
    if (result) compare(result.endsAtMs);
    else fail('Couldn’t play your take. Try again.');
  }
  async function connect() {
    silence();
    if (!preview) {
      setPreview(true);
      return;
    }
    if (await prepare(false)) setPreview(false);
  }
  function select(a: number, b: number) {
    silence();
    from(a);
    to(b);
    locate(a);
    player.current!.currentTime = a;
  }
  return (
    <>
      <audio
        ref={player}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const seconds = e.currentTarget.duration;
          if (!Number.isFinite(seconds) || seconds < 0.3) {
            fail('Choose a longer audio file with a known duration.');
            return;
          }
          duration(seconds);
          to(Math.min(seconds, 4));
        }}
        onError={() => fail('Can’t read this audio. Try an MP3 or WAV file.')}
      />
      {length > 0 && (
        <>
          <div className="ear-player ear-editor">
            <div className="ear-meta">
              <span>{file.name}</span>
              <span>
                {stamp(position)} / {stamp(length)}
              </span>
            </div>
            <label>
              Find a phrase
              <input
                type="range"
                aria-label="Recording position"
                min="0"
                max={length}
                step=".01"
                value={position}
                disabled={recording}
                onChange={(e) => {
                  silence();
                  const t = Number(e.target.value);
                  locate(t);
                  player.current!.currentTime = t;
                }}
              />
            </label>
            <div className="read-buttons">
              <button
                disabled={recording || position > length - 0.25}
                onClick={() =>
                  select(
                    position,
                    Math.min(length, position + Math.max(0.3, end - start))
                  )
                }
              >
                Set start · {stamp(start)}
              </button>
              <button
                disabled={recording || position < start + 0.25}
                onClick={() => select(start, position)}
              >
                Set end · {stamp(end)}
              </button>
              <button
                disabled={recording || end >= length - 0.25}
                onClick={() => select(end, Math.min(length, end + (end - start)))}
              >
                Next phrase <Icon name="next" size={15} />
              </button>
            </div>
            <div className="read-buttons">
              <button
                className="primary"
                disabled={busy || recording}
                onClick={() => void listen()}
              >
                <Icon name={playing ? 'pause' : 'play'} />
                {playing ? 'Stop' : 'Play phrase'}
              </button>
              <button aria-pressed={loop} onClick={() => repeat(!loop)}>
                <Icon name="repeat" />
                Loop {loop ? 'on' : 'off'}
              </button>
              <label>
                Speed
                <select
                  value={rate}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    speed(n);
                    player.current!.playbackRate = n;
                  }}
                >
                  {[0.5, 0.65, 0.8, 1].map((n) => (
                    <option key={n} value={n}>
                      {n}×
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          <div className="ear-strip">
            <span role="status">
              {recording
                ? 'Recording keys…'
                : take
                  ? 'Compare by ear'
                  : 'Hum it, then try it'}
            </span>
            <div className="read-buttons">
              <button disabled={busy} onClick={() => void begin()}>
                {recording ? 'Finish take' : take ? 'New take' : 'Record keys'}
              </button>
              {take && !recording && (
                <button disabled={busy} onClick={() => void mine()}>
                  {until ? 'Stop take' : 'Hear my take'}
                </button>
              )}
            </div>
          </div>
          <Keyboard
            preview={preview}
            play={(input: KeyInput) => record.current?.record(input, false)}
            range={[41, 84]}
            disabled={busy || recording}
            connect={() => void connect()}
            caption={preview ? 'On screen' : 'MIDI'}
          />
          <p>
            Try one layer at a time. Sing the tune, find the lowest notes, then fill in
            the chords. Compare by ear. Your take lasts until you change files or leave.
          </p>
        </>
      )}
      {(issue || error) && <p role="alert">{error || issue}</p>}
    </>
  );
}

export default function Lab() {
  const [source, choose] = useState<{ file: File; key: number }>();
  return (
    <>
      <a className="text-link" href="#/ear">
        <Icon name="previous" /> Ear training
      </a>
      <h1>Play a recording by ear</h1>
      <p>
        Choose a file on this device. Loop a few seconds and slow it down without changing
        the pitch. Audio stays in this tab.
      </p>
      <label className="ear-file">
        <Icon name="waveform" />
        {source ? 'Change audio file' : 'Choose an audio file'}
        <input
          type="file"
          accept="audio/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) choose((old) => ({ file, key: (old?.key ?? 0) + 1 }));
            e.target.value = '';
          }}
        />
      </label>
      {source && <Recording key={source.key} file={source.file} />}
    </>
  );
}
