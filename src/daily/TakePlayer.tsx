import { useEffect, useRef, useState } from 'react';
import { session, useAudioTick, type ClipNote } from '../audio/index.ts';
import Icon from '../Icon.tsx';
import { clipLength, sideBySide, type Take } from './music.ts';
import './takes.css';

/** Small piano rolls show the real onset, duration and pitch of each played key. */
function Roll({
  take,
  progress,
  low,
  range,
  length,
}: {
  take: Take;
  progress: number;
  low: number;
  range: number;
  length: number;
}) {
  const scale = 270 / length;
  return (
    <svg
      className="take-roll"
      viewBox="0 0 280 62"
      aria-hidden="true"
      preserveAspectRatio="none"
    >
      {[10, 24, 38, 52].map((y) => (
        <path key={y} d={'M0 ' + y + 'h280'} stroke="currentColor" opacity=".1" />
      ))}
      {take.notes.map((n, i) => (
        <rect
          key={i}
          x={n.at * scale + 3}
          y={48 - ((n.pitch - low) * 40) / range}
          rx="2.5"
          width={Math.max(3, n.duration * scale)}
          height="6"
          fill="currentColor"
          opacity=".85"
        />
      ))}
      {progress >= 0 && progress <= 1 && (
        <path d={'M' + (3 + progress * 270) + ' 0v62'} stroke="#fff" strokeWidth="2" />
      )}
    </svg>
  );
}

type Track = 'first' | 'latest' | 'both' | 'example';
interface Label {
  detail?: string;
  title: string;
  date?: string;
}
interface Props {
  first?: Take | null;
  latest?: Take | null;
  firstLabel?: Label;
  latestLabel?: Label;
  example?: { label: string; notes: ClipNote[] };
}

/** Recap and Journey share a single cancellable player. A direct visit to
 * Journey unlocks sound on the first click, without asking for MIDI access. */
export default function TakePlayer({
  first,
  latest,
  firstLabel = { title: 'First take' },
  latestLabel = { title: 'Latest take' },
  example,
}: Props) {
  const [play, setPlay] = useState<{
    track: Track;
    startsAtMs: number;
    endsAtMs: number;
  } | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState(false);
  const request = useRef({ id: 0 });
  const time = useAudioTick(!!play, 30);
  const active = play && time <= play.endsAtMs ? play : null;
  function stop() {
    request.current.id++;
    session.stopClip();
    setPlay(null);
    setWaiting(false);
  }
  useEffect(() => {
    const pending = request.current;
    const hidden = () => {
      if (document.hidden) stop();
    };
    document.addEventListener('visibilitychange', hidden);
    return () => {
      document.removeEventListener('visibilitychange', hidden);
      pending.id++;
      session.stopClip();
    };
  }, []);
  useEffect(() => {
    if (!play) return;
    const timer = window.setTimeout(
      stop,
      Math.max(0, play.endsAtMs - performance.now() + 200)
    );
    return () => window.clearTimeout(timer);
  }, [play]);

  async function listen(track: Track) {
    stop();
    setError(false);
    if (active?.track === track) return;
    const notes =
      track === 'example'
        ? example!.notes
        : track === 'both'
          ? sideBySide(first!, latest!)
          : track === 'first'
            ? first!.notes
            : latest!.notes;
    const id = request.current.id;
    if (session.status !== 'ready') {
      setWaiting(true);
      await session.startSound();
      if (request.current.id !== id) return;
      setWaiting(false);
    }
    const result = session.playClip(notes);
    if (result) setPlay({ ...result, track });
    else setError(true);
  }
  const pitches = [...(first?.notes ?? []), ...(latest?.notes ?? [])].map((n) => n.pitch);
  const low = Math.min(...pitches);
  const range = Math.max(5, Math.max(...pitches) - low);
  const length = Math.max(
    clipLength(first?.notes ?? []),
    clipLength(latest?.notes ?? [])
  );
  return (
    <div className="take-player">
      {(first || latest) && (
        <div className="take-pair">
          {(['first', 'latest'] as const).map((track) => {
            const take = track === 'first' ? first : latest;
            const label = track === 'first' ? firstLabel : latestLabel;
            if (!take) return null;
            const offset =
              active?.track === 'both' && track === 'latest' && first
                ? clipLength(first.notes) + 0.85
                : 0;
            const elapsed =
              active && (active.track === 'both' || active.track === track)
                ? (time - active.startsAtMs) / 1000 - offset
                : -1;
            const playing = active?.track === track;
            return (
              <button
                key={track}
                disabled={waiting}
                aria-pressed={playing}
                onClick={() => void listen(track)}
              >
                <span>
                  <Icon name={playing ? 'pause' : 'play'} size={16} />
                  {label.title}
                </span>
                {label.date && <small>{label.date}</small>}
                <Roll
                  take={take}
                  progress={elapsed <= clipLength(take.notes) ? elapsed / length : -1}
                  low={low}
                  range={range}
                  length={length}
                />
                <small>
                  {label.detail ??
                    (take.assisted ? 'With key guides' : 'Without key guides')}
                </small>
              </button>
            );
          })}
        </div>
      )}
      <div className="listen-actions">
        {first && latest && (
          <button
            disabled={waiting}
            className="listen-both"
            onClick={() => void listen('both')}
          >
            <Icon name={active?.track === 'both' ? 'pause' : 'sound'} />
            {active?.track === 'both' ? 'Stop playback' : 'Play both takes'}
          </button>
        )}
        {example && (
          <button
            disabled={waiting}
            className="listen-both"
            onClick={() => void listen('example')}
          >
            <Icon name={active?.track === 'example' ? 'pause' : 'waveform'} />
            {active?.track === 'example' ? 'Stop example' : example.label}
          </button>
        )}
      </div>
      {waiting && <small role="status">Preparing the piano…</small>}
      {error && <p role="alert">Sound couldn’t start. Try playing it again.</p>}
    </div>
  );
}
