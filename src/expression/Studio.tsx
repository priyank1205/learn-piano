import { useState } from 'react';
import { artwork } from '../song/catalog.ts';
import { barLabel } from '../song/course/music.ts';
import { useProgressStore } from '../store/index.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { chapters, chapterOf, skills, nameOf, studio } from './course.ts';
import { adjustment, planFor, type Plan } from './plan.ts';
import Practice from './Practice.tsx';
import Concert from './Concert.tsx';
import { write } from './save.ts';
import './studio.css';

function Programmes({ plan }: { plan: Plan }) {
  return (
    <details className="mu-info ex-programmes" open={plan.completed === plan.all.length}>
      <summary>Complete performances · {plan.programmes.size} / 2</summary>
      <p>
        Choose one lyrical and one dramatic work. First, explore both of its passages and
        carry each into a longer phrase.
      </p>
      <p>
        For each complete work, play on a responsive piano on two separate days. Include a
        teacher’s response on at least one successful day.
      </p>
      {(['Lyrical', 'Dramatic'] as const).map((kind) => (
        <div key={kind} className="mu-stack">
          <span className="mu-label">
            {kind} {plan.programmes.has(kind) ? '· Complete' : ''}
          </span>
          {plan.projects
            .filter((p) => p.kind === kind)
            .map((p) => (
              <a key={p.work.id} className="ex-row" href={p.href}>
                <b>{p.work.name}</b>
                <small>
                  {p.done
                    ? 'Complete'
                    : p.ready
                      ? p.days + ' performance days'
                      : p.pair.filter((s) => s.done).length + ' / 2 studies'}{' '}
                  →
                </small>
              </a>
            ))}
        </div>
      ))}
    </details>
  );
}
function Overview({ plan }: { plan: Plan }) {
  const { settings } = useProgressStore();
  const [busy, wait] = useState(false);
  const [error, fail] = useState('');
  const active = !!settings.musicality?.expression?.active;
  async function pin() {
    wait(true);
    fail('');
    try {
      await write({ active: !active });
    } catch {
      fail('Couldn’t update your preference. Try again.');
    } finally {
      wait(false);
    }
  }
  const { next, concert, finished, resting } = plan;
  const headline = next?.topic;
  return (
    <>
      <div className="mu-row mu-between">
        <h1>Expressive mastery</h1>
        <div className="mu-meter">
          <small>
            {plan.completed} of {plan.all.length} studies · {plan.programmes.size} of 2
            performances
          </small>
          <progress
            value={plan.count}
            max={plan.total}
            aria-label="Expressive studies and performances"
          />
        </div>
      </div>
      <section
        className="mu-panel ex-cover"
        style={artwork(headline?.song ?? concert?.work.id ?? 'fur-elise')}
      >
        <span className="mu-label">
          {resting
            ? 'Take a break'
            : next && headline
              ? skills[headline.skill] +
                ' · ' +
                (next.fresh ? 'Longer phrase' : next.retry ? 'One refinement' : '3–5 min')
              : finished
                ? 'Your repertoire'
                : 'Complete performance'}
        </span>
        <h2>
          {resting
            ? 'Leave the keys for today'
            : next && headline
              ? headline.title
              : concert
                ? concert.work.name
                : finished
                  ? 'Keep the sound alive'
                  : 'Let the music settle'}
        </h2>
        {next && headline && (
          <b>
            {nameOf(headline)} · {barLabel(headline)}
          </b>
        )}
        <p>
          {resting
            ? 'Your notes are saved. Check the movement with a teacher before trying again.'
            : next
              ? adjustment(next)
              : concert
                ? 'Connect two expressive ideas in one uninterrupted performance.'
                : finished
                  ? 'Keep testing your ideas with a teacher, in different rooms and on different pianos.'
                  : 'Return another day or open a different study below.'}
        </p>
        {(next || concert) && (
          <a href={plan.url} className="action primary">
            {next
              ? next.fresh
                ? 'Play the longer phrase'
                : next.retry
                  ? 'Refine this passage'
                  : 'Start study'
              : 'Prepare a performance'}{' '}
            →
          </a>
        )}
      </section>
      <div className="mu-row mu-between ex-sub">
        <small>
          {active
            ? 'Your next study appears in Tonight and Practise.'
            : 'A short, optional focus alongside daily practice.'}
        </small>
        <button aria-pressed={active} disabled={busy} onClick={() => void pin()}>
          {active ? 'Remove from Practise' : 'Add to Practise'}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <details className="mu-info">
        <summary>How do I know it’s working?</summary>
        <p>
          Play two readings and save the one you want to communicate. On another day, try
          it in a longer phrase before reading your notes. Both tries must feel
          comfortable and sound clear.
        </p>
        <p>
          On a fixed-touch keyboard, use timing and releases. Explore any study now. For
          touch, dynamics and voicing, return on a responsive instrument. Pedal studies
          also need a real sustain pedal.
        </p>
        <p>
          MIDI and audio observations help you listen. You enter the feedback yourself.
          Performance checks stay separate from lesson grades and diploma results.
        </p>
        <div className="mu-row">
          <a className="text-link" href="#/musicality?lessons">
            Start with the fundamentals →
          </a>
          <a className="text-link" href="#/musicality?artistry">
            Compare model readings →
          </a>
        </div>
      </details>
      <div className="ex-head">
        <h3>Studies</h3>
        <small>Choose any passage</small>
      </div>
      <div className="ex-chapters">
        {chapters.map((chapter, i) => {
          const group = plan.all.filter((s) => chapterOf(s.topic) === i);
          return (
            <details key={chapter} open={next && group.includes(next)}>
              <summary>
                <span>0{i + 1}</span>
                <b>{chapter}</b>
                <small>
                  {group.filter((s) => s.done).length} / {group.length}
                </small>
              </summary>
              {group.map((s) => (
                <a
                  key={s.topic.id}
                  className="ex-row"
                  href={s.href}
                  aria-current={s === next ? 'step' : undefined}
                >
                  <div>
                    <b>{s.topic.title}</b>
                    <small>
                      {nameOf(s.topic)} · {barLabel(s.topic)} · {skills[s.topic.skill]}
                    </small>
                  </div>
                  <small>{s === next ? 'Next' : s.status} →</small>
                </a>
              ))}
            </details>
          );
        })}
      </div>
      <Programmes plan={plan} />
      <div className="mu-row mu-between">
        <a className="text-link" href="#/diploma">
          Diploma studio →
        </a>
        <a className="text-link" href="#/ensemble">
          Ensemble playing
        </a>
        <a className="text-link" href="#/journey?progress">
          Weekly progress check →
        </a>
      </div>
    </>
  );
}
export default function Studio({ query }: { query: URLSearchParams }) {
  const { settings } = useProgressStore();
  const time = usePracticeTime();
  const [updated, refresh] = useState(0);
  const plan = planFor(settings.musicality?.expression, Math.max(time, updated));
  const selected = plan.all.find((s) => s.topic.id === query.get('expression'));
  const project = plan.projects.find((p) => p.work.id === query.get('perform'));
  return (
    <section className="mu ex">
      <div className="mu-row mu-between">
        <a className="text-link" href={project || selected ? studio : '#/musicality'}>
          ← {project || selected ? 'Expressive mastery' : 'Musicality'}
        </a>
        <span className="mu-label">Phase 4 · Piano</span>
      </div>
      {project ? (
        <Concert project={project} refresh={refresh} />
      ) : selected ? (
        <Practice progress={selected} plan={plan} refresh={refresh} />
      ) : (
        <Overview plan={plan} />
      )}
    </section>
  );
}
