import { useState } from 'react';
import Icon from '../Icon.tsx';
import { names } from '../curriculum/patterns.ts';
import { advanced, phases } from './advanced.ts';
import { fromBar } from './passage.ts';
import type { Place } from '../song/skills/progress.ts';
import { byId, url, type Lesson } from './course.ts';
import type { Progress, TechniqueState } from './plan.ts';
import { toolsFor, type Practice } from './practice.ts';
import './studio.css';

type StudioProps = { source?: Place; progress: Progress[]; current: Progress };

export function StudioMenu({ progress, current, source }: StudioProps) {
  const { unit, stage } = current.lesson.studio!;
  const list = progress.filter((p) => p.lesson.studio);
  const completed = list.filter((p) => p.done).length;
  const here = list.filter((p) => p.lesson.studio?.unit === unit);
  return (
    <>
      <div className="tc-row tc-between tc-heading">
        <h1>Advanced technique</h1>
        <a className="tc-progress" href="#/technique?lessons">
          <span>
            {completed} of {list.length}
            <span className="tx-count"> passed</span>
          </span>
          <progress value={completed} max={list.length} />
        </a>
      </div>
      <details className="tx-picker">
        <summary>
          <Icon name="piano" size={20} />
          <b>{unit.title}</b>
          <span>Change focus</span>
          <Icon name="next" size={17} />
        </summary>
        <div>
          {advanced.map((u, i) => {
            const group = list.filter((p) => p.lesson.studio?.unit === u);
            const next =
              group.find((p) => p.retry) ?? group.find((p) => !p.done) ?? group[0]!;
            return (
              <a
                key={u.title}
                href={url(next.lesson)}
                aria-current={unit === u ? 'true' : undefined}
              >
                <small>{String(i + 1).padStart(2, '0')}</small>
                <b>{u.title}</b>
                <span>
                  {group.filter((p) => p.done).length} / {group.length}
                </span>
              </a>
            );
          })}
        </div>
      </details>
      <div className="tx-steps" aria-label="Studies in this focus">
        {here.map((p, i) => (
          <a
            href={fromBar(p.lesson, source)}
            key={p.lesson.id}
            aria-current={i === stage ? 'step' : undefined}
            aria-label={
              i +
              1 +
              ' ' +
              phases[i] +
              ' · ' +
              p.lesson.title +
              (p.done ? ' · passed' : '')
            }
          >
            <small>
              {p.done ? <Icon name="check" size={14} /> : <span>{i + 1}</span>}{' '}
              {phases[i]}
              <span className="tx-short">{['Explore', 'Vary', 'Combine'][i]}</span>
            </small>
            <b>{p.lesson.title}</b>
          </a>
        ))}
      </div>
    </>
  );
}

// Timing positions and pitch heights come from the exercise. The two colours
// refer to the written parts and do not infer hands from MIDI.
function MapLine({ lesson, at }: { lesson: Lesson; at: number }) {
  const { steps, fingers } = lesson.exercise;
  const pitches = steps.flatMap((s) => s.keys);
  const low = Math.min(...pitches),
    high = Math.max(...pitches);
  const x = (i: number) => 12 + (steps[i]!.at / steps.at(-1)!.at) * 496;
  const y = (n: number) => (high === low ? 37 : 62 - ((n - low) / (high - low)) * 50);
  return (
    <svg viewBox="0 0 520 76" className="tx-line" aria-hidden="true">
      {steps.map((s, i) => (
        <g key={i}>
          <path
            d={'M' + x(i) + ' 6v64'}
            stroke={i === at ? 'var(--gold-40)' : '#ffffff10'}
          />
          {s.keys.map((k, j) => (
            <circle
              key={j}
              cx={x(i)}
              cy={y(k)}
              r={i === at ? 5 : 3.3}
              fill={
                i === at
                  ? 'var(--gold)'
                  : j < (fingers[i]?.left?.length ?? 0)
                    ? 'var(--aqua)'
                    : 'var(--violet)'
              }
            />
          ))}
        </g>
      ))}
    </svg>
  );
}

export function Coaching({
  current: p,
  source,
  pinned,
  daily,
  save,
  resting,
}: {
  current: Progress;
  source?: Place;
  pinned: boolean;
  daily?: boolean;
  save: (state: TechniqueState) => Promise<boolean>;
  resting: boolean;
}) {
  const [saving, wait] = useState(false);
  const l = p.lesson,
    studio = l.studio!,
    control = p.control!;
  const simpler = byId(studio.unit.prepare)!;
  const pair = control.repeats;
  return (
    <section className="tc-panel tx-control">
      <div className="tc-row tc-between">
        <h3>
          {p.days >= 2
            ? 'Passed on different days'
            : p.done
              ? 'Check it again another day'
              : 'Build a steady tempo'}
        </h3>
        <small>
          {control.best
            ? 'Repeated comfortably · ' + control.best + ' bpm'
            : 'Target · ' + control.target + ' bpm'}
        </small>
      </div>
      <div className="tx-tempo">
        <strong>
          {control.speed} <small>bpm</small>
        </strong>
        <p>{control.reason}</p>
      </div>
      <details>
        <summary>How tempo changes</summary>
        <p>
          Choose your own pace. Two clean, comfortable MIDI checks at the same tempo
          suggest a 4 bpm increase, up to {control.target} bpm. A slip or tension brings
          the next suggestion down. Guided practice alone never raises it.
        </p>
        <p>
          {pair} of 2 checks at the last pace. One comfortable pass at target earns lesson
          credit. A pass on another day checks recall.
        </p>
      </details>
      <div className="tc-row tc-between">
        <a
          className="text-link"
          href={fromBar(simpler, source) + '&prepareFor=' + encodeURIComponent(l.id)}
        >
          Start smaller · {simpler.title}
        </a>
        {!resting && (
          <button
            disabled={saving}
            className="quiet"
            aria-pressed={pinned}
            onClick={async () => {
              wait(true);
              await save({ focus: pinned ? undefined : { id: l.id, since: Date.now() } });
              wait(false);
            }}
          >
            {pinned ? 'Remove daily focus' : 'Use for my next technique warm-up'}
          </button>
        )}
      </div>
      {pinned && (
        <small role="status">
          Selected until your next pass.{' '}
          {daily === false
            ? 'Technique warm-ups are off. Change them in How checks & daily practice work.'
            : daily
              ? 'Technique is your preferred warm-up.'
              : 'Daily practice still rotates skills.'}
        </small>
      )}
    </section>
  );
}

export function PracticeTools({
  lesson,
  point,
  start,
  disabled,
}: {
  lesson: Lesson;
  point: number;
  start: (work: Practice) => void;
  disabled: boolean;
}) {
  const ex = lesson.exercise;
  const [chosen, pick] = useState<number>();
  const at = chosen ?? point;
  const options = toolsFor(lesson, at);
  return (
    <details className="tx-tools">
      <summary>
        <Icon name="repeat" size={16} /> Practice tools{' '}
        <span>Isolate a change or try a variation</span>
        <Icon name="next" size={15} />
      </summary>
      <div className="tx-content">
        <p>{lesson.studio!.unit.reset}</p>
        <MapLine lesson={lesson} at={at} />
        <div className="tc-row tc-between tx-range">
          <label htmlFor="tx-spot">Land on {names(ex.steps[at]!.keys, ex)}</label>
          <small>
            Change {at + 1} / {ex.steps.length}
          </small>
          <input
            type="range"
            min={1}
            max={ex.steps.length - 1}
            id="tx-spot"
            value={at}
            onChange={(e) => pick(Number(e.target.value))}
          />
        </div>
        <div className="tc-row">
          {options.map((work, i) => (
            <button
              key={work.name}
              disabled={disabled}
              onClick={() => start(work)}
              className={!i ? 'primary' : ''}
            >
              {work.name}
            </button>
          ))}
        </div>
        <small>
          Loops and backward practice end at your chosen landing. Rehearsals don’t affect
          progress.
        </small>
      </div>
    </details>
  );
}

// The final dot is the next downbeat. Both rows cover one beat even
// when a learner advances through it one note at a time.
export function PulseGuide({
  rates,
  position,
  beat,
}: {
  rates: { left: number; right: number };
  position: number;
  beat?: number;
}) {
  const fraction = Math.min(position, 1);
  return (
    <div
      className="tx-pulse"
      role="img"
      aria-label={
        rates.right + ' right and ' + rates.left + ' left per beat. Start both together.'
      }
    >
      {(['right', 'left'] as const).map((side) => {
        const count = rates[side];
        return (
          <div key={side}>
            <span>
              {side === 'left' ? 'Left' : 'Right'} · {count}
            </span>
            <div>
              {Array.from({ length: count + 1 }, (_, i) => (
                <i
                  key={i}
                  style={{ left: (i / count) * 100 + '%' }}
                  data-current={Math.abs(fraction - i / count) < 0.00001}
                />
              ))}
              {beat !== undefined && beat >= 0 && (
                <b style={{ left: Math.min(beat, 1) * 100 + '%' }} />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
