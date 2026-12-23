import { useEffect, useRef, useState } from 'react';
import { session, useAudioSession } from '../audio/index.ts';
import { midi, useMidiState } from '../midi.ts';
import { ChordWatcher } from '../hud/chords.ts';
import { keyName } from '../theory.ts';
import { store } from '../store/index.ts';
import Icon from '../Icon.tsx';
import Instrument, { type KeyInput } from './Instrument.tsx';
import type { Observation } from './profile.ts';

export function Welcome({
  onReady,
  resume,
}: {
  onReady?: (preview: boolean) => void;
  resume?: boolean;
}) {
  const device = useMidiState();
  const sound = useAudioSession();
  const [preview, setPreview] = useState(false);
  const [notes, setNotes] = useState<number[]>([]);
  const connected = !!device.connectedInput && sound.status === 'ready';
  const listening = connected || preview;
  const waiting = device.status === 'enabling';
  const busy = sound.status === 'starting';
  const complete = notes.length >= 3 && listening && sound.status === 'ready';
  useEffect(
    () =>
      midi.onDisconnect(() => {
        if (!preview) setNotes([]);
      }),
    [preview]
  );
  function tryScreen() {
    void session.startSound();
    setNotes([]);
    setPreview(true);
  }
  function connect() {
    setNotes([]);
    setPreview(false);
    void session.start();
  }
  const help =
    sound.error ||
    (preview
      ? 'Tap the keys below or use A, S and D. This walkthrough won’t measure your piano skills.'
      : connected
        ? 'Turn the volume down on your keyboard. You should hear the piano through your computer.'
        : device.error
          ? 'requestMIDIAccess' in navigator
            ? 'Allow MIDI access in Chrome’s site settings, then try again.'
            : device.error
          : waiting
            ? 'Allow MIDI access in Chrome. If the prompt is missing, check site permissions.'
            : device.status === 'ready' && !device.connectedInput
              ? 'Waiting for your keyboard. Check the USB cable and switch the keyboard on.'
              : 'Plug in your keyboard via USB and turn its volume down. We’ll play the sound through your computer.');
  return (
    <div className="welcome">
      <section className="hero">
        <div className="hero-content">
          <div className="date-line">
            <Icon name={complete ? 'check' : 'moon'} size={17} />
            {resume
              ? 'Resume your session'
              : preview
                ? 'On-screen preview'
                : connected
                  ? 'Keyboard connected'
                  : 'First session · About 5 min'}
          </div>
          <h1>
            {complete
              ? 'Can you hear it?'
              : listening
                ? 'Play any three notes'
                : 'Let’s hear you play'}
          </h1>
          <p role="status">
            {complete
              ? 'Three notes came through. Check that you can hear the piano before we continue.'
              : help}
          </p>
          <div className="hero-actions">
            {complete ? (
              <>
                <button className="action primary" onClick={() => onReady?.(preview)}>
                  Yes, I hear it <Icon name="arrow" />
                </button>
                <button className="action secondary" onClick={() => session.testChord()}>
                  <Icon name="sound" /> Test sound
                </button>
              </>
            ) : !listening || sound.status === 'error' ? (
              <>
                <button
                  className="action primary"
                  disabled={
                    waiting ||
                    busy ||
                    (device.status === 'ready' && !device.connectedInput && !sound.error)
                  }
                  onClick={connect}
                >
                  <Icon name="cable" />
                  {busy
                    ? 'Starting sound…'
                    : waiting
                      ? 'Connecting…'
                      : device.status === 'ready' &&
                          !device.connectedInput &&
                          !sound.error
                        ? 'Waiting for USB…'
                        : device.error || sound.error
                          ? 'Try again'
                          : device.connectedInput
                            ? 'Start sound'
                            : 'Connect keyboard'}
                </button>
                {!resume && (
                  <button className="action secondary" onClick={tryScreen}>
                    Try on screen
                  </button>
                )}
                {!resume && (
                  <a className="text-link" href="#/path?choose">
                    Already play? Choose your stage <Icon name="arrow" size={15} />
                  </a>
                )}
              </>
            ) : (
              <>
                <button
                  className="action secondary"
                  disabled={sound.status !== 'ready'}
                  onClick={() => session.testChord()}
                >
                  <Icon name="sound" /> Test sound
                </button>
                {preview && (
                  <button className="plain" onClick={connect}>
                    Use MIDI
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </section>
      <Instrument
        preview={preview || (!connected && !resume)}
        caption={listening ? 'Sound check' : resume ? 'Your keyboard' : 'Try a note'}
        onKey={({ pitch, down, event }) => {
          if (!down || resume) return;
          if (!event) setPreview(true);
          setNotes((old) => [...old, pitch].slice(-3));
        }}
      >
        {listening ? (
          <span className="sound-check" aria-live="polite">
            {[0, 1, 2].map((i) => (
              <span key={i} className={notes[i] != null ? 'heard' : ''}>
                {notes[i] != null ? keyName(notes[i]) : i + 1}
              </span>
            ))}
          </span>
        ) : resume ? (
          'Connect to continue'
        ) : (
          'Tap a key or type A to K'
        )}
      </Instrument>
    </div>
  );
}

export function Warmup({
  preview,
  done,
  isNew,
}: {
  preview: boolean;
  done: (value?: Observation) => void;
  isNew: () => void;
}) {
  const seen = useRef<Observation | undefined>(undefined);
  const [watcher] = useState(() => new ChordWatcher());
  const [last, setLast] = useState<number>();
  const [enough, setEnough] = useState(false);
  const started = last !== undefined;
  useEffect(() => {
    if (!started) return;
    const timer = window.setTimeout(() => setEnough(true), 45000);
    return () => window.clearTimeout(timer);
  }, [started]);
  useEffect(() => {
    if (preview) return;
    let frame: number;
    function poll() {
      const change = watcher.poll(performance.now());
      const obs = seen.current;
      if (obs && change) {
        if (change.changeLatencyMs !== null) obs.changes++;
        if (change.item && !obs.shapes.includes(change.item.itemId))
          obs.shapes.push(change.item.itemId);
      }
      frame = requestAnimationFrame(poll);
    }
    frame = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(frame);
  }, [watcher, preview]);
  function listen({ down, pitch, event }: KeyInput) {
    if (event) watcher.handle(event);
    if (!down) return;
    setLast(pitch);
    if (!event) return;
    const o = seen.current ?? {
      low: pitch,
      high: pitch,
      bothRegisters: false,
      shapes: [],
      changes: 0,
    };
    const low = Math.min(o.low, pitch);
    const high = Math.max(o.high, pitch);
    seen.current = {
      ...o,
      low,
      high,
      bothRegisters: low < store.settings.splitPoint && high >= store.settings.splitPoint,
    };
  }
  return (
    <>
      <section className="first-prompt">
        <div className="date-line">
          <Icon name="waveform" /> Free play · About 45 sec
        </div>
        <h1>Play anything you like</h1>
        <p>
          {enough
            ? 'That’s plenty to start with. Finish the phrase whenever you like.'
            : preview
              ? 'Try a tune, a few notes or a chord. Move on whenever you like.'
              : 'A few notes or a familiar tune will help me choose where to start.'}
        </p>
        <div className="first-actions">
          {last === undefined ? (
            <>
              <button className="primary" onClick={isNew}>
                I’m new to piano <Icon name="arrow" />
              </button>
              <button className="plain" onClick={() => done()}>
                I’ve played before
              </button>
            </>
          ) : (
            <>
              <button className="primary" onClick={() => done(seen.current)}>
                I’m ready <Icon name="arrow" />
              </button>
              <button className="plain" onClick={isNew}>
                I’m new to piano
              </button>
            </>
          )}
        </div>
      </section>
      <Instrument
        preview={preview}
        onKey={listen}
        caption={last === undefined ? 'Your turn' : 'Playing freely'}
      />
    </>
  );
}
