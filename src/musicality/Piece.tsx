import { compactScore } from '../keyboard/range.ts';
import { useMemo, useState } from 'react';
import { store, useProgressStore } from '../store/index.ts';
import { barLabel } from '../song/course/music.ts';
import { piece } from '../song/catalog.ts';
import { disciplines, url, type Lesson, type Skill } from './course.ts';
import { controls, pieceFor, plain, render, type Mix } from './piece.ts';
import { useSound } from './useSound.ts';
import Icon from '../Icon.tsx';

const cues = {
  Dynamics: 'Follow the loudest part of the phrase. Does the ending settle?',
  Phrasing: 'Notice each release and the space between the last notes.',
  Voicing: 'Hum one hand while you listen. Can you follow it throughout?',
  Pedalling:
    'Listen for notes that carry into the next harmony. This is simulated sustain.',
};
export default function Piece({ l }: { l: Lesson }) {
  const { settings } = useProgressStore();
  const compact = compactScore(settings);
  const { music, span, song, bpm, project } = useMemo(
    () => pieceFor(l, compact),
    [l, compact]
  );
  const key = [song, span.from, span.to].join('.');
  const saved = settings.musicality?.mixes?.[key];
  const [mix, set] = useState<Mix>(() => saved ?? { ...plain, [l.skill]: 1 });
  const [skill, select] = useState<Skill>(l.skill);
  const [issue, fail] = useState('');
  const [busy, wait] = useState(false);
  const [confirmed, confirm] = useState(false);
  const sound = useSound();
  const clip = useMemo(() => render(music, bpm, mix), [music, bpm, mix]);
  const original = useMemo(() => render(music, bpm, plain), [music, bpm]);
  const active = sound.track === 'plain' ? original : clip;
  const duration = Math.max(...active.map((n) => n.at + n.duration));
  async function save() {
    wait(true);
    fail('');
    try {
      const s = store.settings.musicality;
      await store.writeSettings({
        musicality: { ...s, mixes: { ...s?.mixes, [key]: mix } },
      });
      confirm(true);
    } catch {
      fail('Couldn’t save this reading. Try again.');
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <section className="mu-panel mu-score">
        <span className="mu-label">
          Interpretation · {barLabel(span)} · {bpm} bpm
        </span>
        <h2>{piece(song).title}</h2>
        <p>
          Start with {l.skill.toLowerCase()}. Change one thing at a time. Your choices
          play together {compact ? 'on the 61-key copy' : 'at the written pitches'}.
        </p>
        <svg
          viewBox="0 0 600 110"
          role="img"
          aria-label="Written notes. Brighter notes sound stronger. Longer lines ring longer."
        >
          {active.map((n, i) => (
            <rect
              key={i}
              x={(n.at / duration) * 595}
              y={compact ? 103 - (n.pitch - 36) * 1.6 : 103 - (n.pitch - 21) * 1.1}
              width={Math.max(3, (n.duration / duration) * 595)}
              height={4.5}
              rx={2.25}
              fill={
                n.at <= sound.position && sound.position < n.at + n.duration
                  ? 'white'
                  : 'var(--peach)'
              }
              opacity={0.17 + 0.83 * (n.gain ?? 1)}
            />
          ))}
          {sound.track && (
            <path
              stroke="white"
              opacity=".7"
              d={'M' + (sound.position / duration) * 595 + ' 5v100'}
            />
          )}
        </svg>
        <div className="mu-row">
          <button
            className="primary"
            disabled={sound.busy}
            onClick={() => void sound.play('mix', clip)}
          >
            <Icon name="play" />
            {sound.track === 'mix' ? 'Stop' : 'Hear my reading'}
          </button>
          <button
            disabled={sound.busy}
            onClick={() => void sound.play('plain', original)}
          >
            {sound.track === 'plain' ? 'Stop' : 'Hear plain score'}
          </button>
        </div>
        <div className="mu-row mu-picks">
          {disciplines.map((s) => (
            <button key={s} aria-pressed={s === skill} onClick={() => select(s)}>
              {s}
              {mix[s] !== 0 ? ' •' : ''}
            </button>
          ))}
        </div>
        <p>{cues[skill]}</p>
        <div className="mu-row mu-picks">
          {controls[skill].map((name, i) => (
            <button
              disabled={busy}
              key={name}
              aria-pressed={mix[skill] === i}
              onClick={() => {
                sound.stop();
                confirm(false);
                set({ ...mix, [skill]: i });
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="mu-row">
          <button disabled={busy} onClick={() => void save()}>
            {confirmed ? 'Reading saved' : 'Save reading'}
          </button>
          <button
            disabled={busy}
            onClick={() => {
              sound.stop();
              confirm(false);
              set(plain);
            }}
          >
            Reset to plain
          </button>
          <a className="text-link" href={url(l)}>
            Back to study
          </a>
        </div>
        <small role="status">
          {issue ||
            sound.error ||
            (confirmed
              ? 'Saved for this passage on this device.'
              : 'These are listening experiments. The score stays unchanged.')}
        </small>
      </section>
      <a className="mu-apply" href={'#/portfolio?musicality=' + l.id}>
        <Icon name="waveform" />
        <span>
          <b>Record {barLabel(project.selection).toLowerCase()}</b>
          <small>{project.goal}</small>
        </span>
        <Icon name="arrow" />
      </a>
      <a className="text-link" href={url(l) + '&piano'}>
        Compare at a real piano <Icon name="arrow" size={16} />
      </a>
    </>
  );
}
