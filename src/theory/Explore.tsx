import { Guide } from '../teaching/Classroom.tsx';
import { theoryLesson } from '../teaching/theory.ts';
import { useState } from 'react';
import { Key } from 'tonal';
import Keyboard from '../ear/Keyboard.tsx';
import { Treble } from '../curriculum/Staff.tsx';
import { pitch } from '../curriculum/patterns.ts';
import { noteNameOf } from '../theory.ts';
import { midi } from '../midi.ts';
import Icon from '../Icon.tsx';
import { circle } from './tonality.ts';
import type { Topic } from './course.ts';
import { bounds, line, scale, pretty, type Lesson, type Cell } from './music.ts';
import { useListen } from './useListen.ts';

function FirstNote({ high }: { high: boolean }) {
  return (
    <div className="th-note">
      <svg
        viewBox="0 0 174 84"
        role="img"
        aria-label={high ? 'C5 on the staff' : 'Middle C just below the staff'}
      >
        <g transform="translate(3 18)" fill="none">
          {[0, 10, 20, 30, 40].map((y) => (
            <path key={y} d={'M0 ' + y + 'h168'} stroke="currentColor" opacity=".36" />
          ))}
          <Treble />
          <g
            transform={'translate(104 ' + (high ? 15 : 50) + ')'}
            style={{ color: 'var(--gold)' }}
          >
            {!high && <path d="M-16 0h32" stroke="currentColor" strokeWidth="1.6" />}
            <ellipse rx="8" ry="5.3" transform="rotate(-20)" fill="currentColor" />
            <path
              d={high ? 'M-7 1v29' : 'M7 -1v-30'}
              stroke="currentColor"
              strokeWidth="1.6"
            />
          </g>
        </g>
      </svg>
      <strong>{high ? 'C5' : 'C4'}</strong>
    </div>
  );
}

export function Phrase({
  cells,
  active,
  pick,
  beat = false,
}: {
  cells: Cell[];
  active: number;
  pick?: (n: number) => void;
  beat?: boolean;
}) {
  return (
    <div className="th-phrase">
      {cells.map((c, i) => (
        <button
          key={i}
          disabled={!pick || (beat && !c.notes.length)}
          data-active={i === active}
          onClick={() => pick?.(i)}
        >
          <small>{pretty(c.label)}</small>
          {beat ? (
            <b>
              {c.notes.length
                ? '●'
                : cells
                      .slice(0, i)
                      .some(
                        (s, j) => s.notes.length && (s.sustain ?? 0) > (i - j) * s.beats
                      )
                  ? '━'
                  : '·'}
            </b>
          ) : (
            <span>
              {[...c.notes].reverse().map((n) => (
                <b key={n}>{pretty(n)}</b>
              ))}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

function Wheel({ select, chosen }: { select: (n: string) => void; chosen: string }) {
  const info = Key.majorKey(chosen);
  return (
    <div className="th-wheel">
      {circle.map((n, i) => {
        const angle = (i * Math.PI) / 6;
        return (
          <button
            key={n}
            aria-pressed={chosen === n}
            onClick={() => select(n)}
            style={{
              left: 50 + 42 * Math.sin(angle) + '%',
              top: 50 - 42 * Math.cos(angle) + '%',
            }}
          >
            {pretty(n)}
          </button>
        );
      })}
      <div>
        <strong>{pretty(chosen)} major</strong>
        <span>
          {info.alteration === 0
            ? 'No sharps or flats'
            : Math.abs(info.alteration) + ' ' + (info.alteration > 0 ? '♯' : '♭')}
        </span>
        <span>{pretty(info.minorRelative)} minor</span>
      </div>
    </div>
  );
}

export default function Explore({
  topic,
  l,
  next,
}: {
  topic: Topic;
  l: Lesson;
  next: () => void;
}) {
  const [side, choose] = useState<0 | 1>(0);
  const [selected, pick] = useState(0);
  const [home, select] = useState('G');
  const [slow, slowDown] = useState(false);
  const [preview, change] = useState(!midi.connectedInput);
  const [played, mark] = useState<number>();
  const p = useListen();
  const first = topic.id === 'middle';
  const wheel = topic.id === 'fifths';
  const beat = !!l.rhythm;
  const current = l.pair[side];
  const onCircle = wheel && home !== 'G' && home !== 'D';
  const neighbour = circle[(circle.indexOf(home) + 1) % circle.length]!;
  const cells = wheel ? line(scale(home + '4')) : current.cells;
  const active = p.playing ? p.index : selected;
  const guide = cells[active]?.notes.map(pitch);
  const named = cells.flatMap((c) => c.notes).find((n) => pitch(n) === played);
  const tempo =
    (slow ? 0.7 : 1) * (topic.id === 'compound' ? (side ? 60 : 90) : beat ? 84 : 86);
  const go = (i: 0 | 1) => {
    choose(i);
    pick(0);
    mark(undefined);
    if (wheel) select(i ? 'D' : 'G');
    void p.hear(
      wheel ? line(scale(i ? 'D4' : 'G4')) : l.pair[i].cells,
      (slow ? 0.7 : 1) * (topic.id === 'compound' ? (i ? 60 : 90) : beat ? 84 : 86),
      beat
    );
  };
  return (
    <>
      {!p.busy && !p.playing && (
        <Guide
          id={'theory/' + topic.id}
          preview={preview}
          cue={'Break down ' + pretty(current.name) + ' at the piano.'}
          build={() => theoryLesson(topic, l, side, cells)}
        />
      )}
      <div className={'th-panel th-discover' + (wheel ? ' th-with-circle' : '')}>
        <div className="th-demo">
          <div className="th-switch">
            {l.pair.map((e, i) => (
              <button
                key={i}
                aria-pressed={!onCircle && side === i}
                onClick={() => go(i as 0 | 1)}
              >
                {e.name}
              </button>
            ))}
          </div>
          <p>
            {pretty(
              onCircle
                ? home +
                    ' major and ' +
                    Key.majorKey(home).minorRelative +
                    ' minor share a key signature. Move clockwise one fifth to ' +
                    neighbour +
                    ' major and compare their notes.'
                : current.detail
            )}
          </p>
          {first ? (
            <FirstNote high={side === 1} />
          ) : wheel ? (
            <p className="th-wheel-notes">
              {pretty(Key.majorKey(home).scale.join('  '))}
            </p>
          ) : (
            <Phrase
              cells={cells}
              beat={beat}
              active={active}
              pick={(i) => {
                pick(i);
                mark(undefined);
                void p.hear([cells[i]!], tempo, beat, i);
              }}
            />
          )}
          <div className="th-actions">
            <button
              className="th-hear"
              disabled={p.busy}
              onClick={() => {
                mark(undefined);
                if (p.playing) p.halt();
                else void p.hear(cells, tempo, beat);
              }}
            >
              <Icon name={p.playing ? 'pause' : 'sound'} size={18} />
              {p.busy
                ? 'Preparing…'
                : p.playing
                  ? 'Stop'
                  : first
                    ? 'Hear ' + cells[0]!.label
                    : wheel
                      ? 'Hear ' + pretty(home) + ' major'
                      : 'Hear it'}
            </button>
            {!first && (
              <button
                aria-pressed={slow}
                onClick={() => {
                  p.halt();
                  slowDown(!slow);
                }}
              >
                {slow ? 'Normal speed' : 'Slow down'}
              </button>
            )}
            {first && <span className="th-quiet">Try the gold key below</span>}
          </div>
        </div>
        {wheel && (
          <Wheel
            chosen={home}
            select={(n) => {
              select(n);
              if (n === 'D' || n === 'G') choose(n === 'D' ? 1 : 0);
              pick(0);
              mark(undefined);
              void p.hear(line(scale(n + '4')), tempo);
            }}
          />
        )}
      </div>
      {p.issue && <p role="alert">{p.issue}</p>}
      {!beat && (
        <Keyboard
          noteLabelsOnly
          preview={preview}
          play={(e) => {
            if (e.down) mark(e.pitch);
          }}
          caption={
            played === undefined
              ? 'Try any key'
              : 'You played ' + pretty(named ?? noteNameOf(played))
          }
          range={wheel ? [53, 84] : bounds(topic.id, l)}
          guide={guide}
          disabled={p.busy}
          connect={async () => {
            p.halt();
            if (!preview) change(true);
            else if (await p.prepare(false)) change(false);
          }}
        />
      )}
      <div className="th-actions th-forward">
        <span className="th-quiet">
          {beat
            ? 'Low notes mark the pulse. Dots mark the rhythm.'
            : first
              ? 'Switch between the two Cs to compare.'
              : wheel
                ? 'Tap a key on the circle to hear its scale.'
                : 'Tap a group of notes to hear it alone.'}
        </span>
        <button className="primary" onClick={next}>
          Try a question <Icon name="arrow" />
        </button>
      </div>
    </>
  );
}
