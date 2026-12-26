import { correction, sizeOf, otherPiano } from './keyboard/range.ts';
import { useId, useRef } from 'react';
import { session, useAudioSession } from './audio/index.ts';
import { useMidiState } from './midi.ts';
import Icon from './Icon.tsx';
import { allowed } from './keyboard/measure.ts';
import { useProgressStore } from './store/index.ts';

/** Keep setup reachable from any route, including a drill chosen before plugging in. */
export default function ConnectButton({ compact = false }: { compact?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const midi = useMidiState();
  const sound = useAudioSession();
  const input = midi.connectedInput;
  const equipment = useProgressStore().settings;
  const { keyboard } = equipment;
  const found = otherPiano(equipment, input?.id);
  const ready = midi.status === 'ready' && sound.status === 'ready';
  const busy = midi.status === 'enabling' || sound.status === 'starting';
  const failed = midi.status === 'error' || sound.status === 'error';

  function open() {
    dialog.current?.showModal();
    if (!compact) void session.start();
  }

  return (
    <>
      <button
        className={compact ? 'midi-status' : 'primary action'}
        onClick={open}
        aria-haspopup="dialog"
        title={input?.name ?? 'Set up your MIDI keyboard'}
      >
        {compact ? (
          <>
            <span className={input ? 'dot on' : 'dot off'} />
            MIDI{' '}
            {found
              ? found + ' keys'
              : input
                ? 'connected'
                : midi.status === 'enabling'
                  ? 'connecting'
                  : 'offline'}
          </>
        ) : (
          <>
            <Icon name={input ? 'sound' : 'cable'} size={19} />
            {input ? 'Start sound' : 'Connect keyboard'}
          </>
        )}
      </button>
      <dialog
        className="setup"
        ref={dialog}
        aria-labelledby={title}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div className="dialog-body">
          <div className="section-head">
            <h2 id={title}>Keyboard setup</h2>
            <button
              className="icon-button"
              aria-label="Close setup"
              onClick={() => dialog.current?.close()}
            >
              <Icon name="close" size={22} />
            </button>
          </div>
          <p>
            Plug your piano into your computer via USB, switch it on and turn its volume
            down. Allow MIDI access in Chrome when prompted.
          </p>
          <div className="setup-state" role="status">
            <div>
              <Icon name="piano" size={20} /> {input?.name || 'MIDI keyboard'}
              <span className={input ? 'ok' : ''}>
                {input
                  ? 'Connected'
                  : midi.status === 'enabling'
                    ? 'Requesting access'
                    : midi.status === 'error'
                      ? 'Unavailable'
                      : midi.status === 'ready'
                        ? 'Waiting for USB'
                        : 'Offline'}
              </span>
            </div>
            <div>
              <Icon name="sound" size={20} /> Piano sound
              <span className={sound.status === 'ready' ? 'ok' : ''}>
                {sound.status === 'ready'
                  ? 'Ready'
                  : sound.status === 'starting'
                    ? 'Starting…'
                    : sound.status === 'error'
                      ? 'Unavailable'
                      : 'Off'}
              </span>
            </div>
            {midi.status === 'enabling' && (
              <p>
                Allow access in the browser prompt. If it doesn’t appear, open this page
                in Chrome and check MIDI permissions in Site settings.
              </p>
            )}
            {midi.error && (
              <p>
                {midi.error}{' '}
                {'requestMIDIAccess' in navigator &&
                  'Check the MIDI permission in Chrome’s site settings and try again.'}
              </p>
            )}
            {sound.error && <p>{sound.error}</p>}
            {!input && midi.status === 'ready' && (
              <p>
                Listening for a device. Try reconnecting the USB cable.{' '}
                <a href="#/inspector" onClick={() => dialog.current?.close()}>
                  Open MIDI inspector
                </a>
              </p>
            )}
          </div>
          <a className="text-link" href="#/piano" onClick={() => dialog.current?.close()}>
            {found
              ? 'Your ' + found + '-key piano is connected · Switch piano'
              : 'My piano · ' + sizeOf(equipment) + ' keys · Switch or compare'}{' '}
            <Icon name="arrow" size={16} />
          </a>
          {input && (
            <a
              className="text-link"
              href="#/check"
              onClick={() => dialog.current?.close()}
            >
              {keyboard
                ? allowed(correction(equipment, input.id)) + ' · Check again'
                : 'Make sure your timing is marked fairly · 1 min'}{' '}
              <Icon name="arrow" size={16} />
            </a>
          )}
          <div className="toolbar">
            {ready ? (
              <button className="primary" onClick={() => dialog.current?.close()}>
                Done
              </button>
            ) : (
              <button
                className="primary"
                disabled={busy}
                onClick={() => void session.start()}
              >
                {busy ? 'Connecting…' : failed ? 'Try again' : 'Connect keyboard'}
              </button>
            )}
            {sound.status === 'ready' && (
              <button onClick={() => session.testChord()}>
                <Icon name="sound" size={16} /> Test sound
              </button>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
