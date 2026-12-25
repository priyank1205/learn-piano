import { useEffect, useRef, useState } from 'react';

import { Recordings } from '../musicality/AtPiano.tsx';
const clock = (n: number) => {
  const tenth = Math.round(n * 10);
  return Math.floor(tenth / 600) + ':' + ((tenth % 600) / 10).toFixed(1).padStart(4, '0');
};
type Controls = { ready: (v: boolean) => void; paused: boolean };
function Clip({
  file,
  ready,
  discard,
  seconds,
  paused,
}: Controls & { file: Blob; discard: () => void; seconds?: number }) {
  const player = useRef<HTMLAudioElement>(null);
  const link = useRef<HTMLAnchorElement>(null);
  const [metadata, read] = useState<number>();
  const duration = metadata && Number.isFinite(metadata) ? metadata : (seconds ?? 0);
  useEffect(() => {
    if (paused) player.current?.pause();
  }, [paused]);

  const [start, from] = useState(0);
  const [endAt, to] = useState<number>();
  const end = endAt ?? duration;
  const [rate, speed] = useState(1);
  const [loop, repeat] = useState(false);
  const [error, warn] = useState('');
  const [playing, play] = useState(false);
  const [now, seek] = useState(0);
  useEffect(() => {
    const audio = player.current!;
    const url = URL.createObjectURL(file);
    const hide = () => {
      if (document.hidden) audio.pause();
    };
    audio.src = url;
    if (link.current) link.current.href = url;
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      URL.revokeObjectURL(url);
      ready(false);
    };
  }, [file, ready]);
  useEffect(() => {
    if (!playing) return;
    const audio = player.current!;
    let frame = 0;
    const step = () => {
      if (!audio.paused && audio.currentTime >= end) {
        if (loop) audio.currentTime = start;
        else {
          audio.pause();
          audio.currentTime = end;
        }
      }
      seek(audio.currentTime);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [start, end, playing, loop]);
  function begin() {
    const audio = player.current!;
    if (!duration || paused) return;
    warn('');
    if (audio.currentTime < start || audio.currentTime >= end - 0.04)
      audio.currentTime = start;
    audio.playbackRate = rate;
    void audio.play().catch((e) => {
      if (e.name !== 'AbortError')
        warn('Couldn’t play that file. Try a local WAV or MP3.');
    });
  }
  return (
    <div className="mu-stack">
      <div className="mu-row mu-between">
        <b>{file instanceof File ? file.name : 'Recorded part'}</b>
        {!(file instanceof File) && (
          <a
            ref={link}
            download={'My-part' + (file.type.includes('mp4') ? '.m4a' : '.webm')}
            className="text-link"
          >
            Download part
          </a>
        )}
        <button className="text-link" onClick={discard}>
          Remove
        </button>
      </div>
      <audio
        ref={player}
        onLoadedMetadata={(e) => read(e.currentTarget.duration)}
        onDurationChange={(e) => read(e.currentTarget.duration)}
        onPlaying={() => {
          play(true);
          ready(true);
        }}
        onPause={() => play(false)}
        onEnded={() => {
          if (loop && !document.hidden && !paused) begin();
        }}
        onError={() => {
          ready(false);
          warn('Couldn’t load this recording. Try a local WAV or MP3.');
        }}
      />
      {metadata !== undefined &&
        duration < 0.5 &&
        (file instanceof File || seconds !== undefined) && (
          <p role="alert">Choose a longer recording with a known duration.</p>
        )}
      {duration >= 0.5 && (
        <>
          <div className="mu-row mu-between">
            <b>
              {clock(now)} / {clock(duration)}
            </b>
            <small>
              Section · {clock(start)} – {clock(end)}
            </small>
          </div>
          <input
            className="en-range"
            aria-label="Position in recording"
            type="range"
            min={0}
            max={duration}
            step={0.01}
            value={now}
            onChange={(e) => {
              const a = player.current!;
              a.pause();
              a.currentTime = e.target.valueAsNumber;
              seek(a.currentTime);
            }}
          />
          <div className="mu-row">
            <button
              className="primary"
              onClick={() => (playing ? player.current?.pause() : begin())}
            >
              {playing ? 'Pause' : 'Play section'}
            </button>
            <button
              onClick={() => {
                player.current!.currentTime = start;
                seek(start);
              }}
            >
              Back to start
            </button>
            <button aria-pressed={loop} onClick={() => repeat(!loop)}>
              Loop {loop ? 'on' : 'off'}
            </button>
            <label>
              Speed{' '}
              <select
                value={rate}
                onChange={(e) => {
                  const r = Number(e.target.value);
                  player.current!.playbackRate = r;
                  speed(r);
                }}
              >
                {[0.5, 0.65, 0.8, 0.9, 1].map((r) => (
                  <option key={r} value={r}>
                    {Math.round(r * 100)}%
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="mu-row">
            <button disabled={now > end - 0.5} onClick={() => from(now)}>
              Set start here
            </button>
            <button disabled={now < start + 0.5} onClick={() => to(now)}>
              Set end here
            </button>
            <button
              className="text-link"
              onClick={() => {
                from(0);
                to(undefined);
              }}
            >
              Use whole track
            </button>
          </div>
          <small>
            Leave a breath before your entry. Try the loop, then turn it off and play
            through once at full speed.
          </small>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export default function Track({
  ready,
  paused,
  busy,
}: Controls & { busy: (v: boolean) => void }) {
  return (
    <div hidden={paused}>
      <section className="mu-panel en-track">
        <span className="mu-label">Play along</span>
        <Recordings
          single
          busy={busy}
          stopModel={() => {}}
          renderTrack={(file, discard, seconds) => (
            <Clip
              file={file}
              seconds={seconds}
              ready={ready}
              discard={discard}
              paused={paused}
            />
          )}
        />
      </section>
    </div>
  );
}
