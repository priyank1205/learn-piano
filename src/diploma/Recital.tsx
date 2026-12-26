import Icon from '../Icon.tsx';
import { artwork, piece } from '../song/catalog.ts';
import { useProgressStore } from '../store/index.ts';
import { studioUrl } from './course.ts';
import { programme, type Programme } from './plan.ts';
import { History, Review } from './Review.tsx';

const transitions = [
  'Begin from silence. Hear the slow subject once before you play.',
  'Release the fugue completely. Hear the new pulse before the upward gesture.',
  'Make the first ripple a contrast to the sonata’s closing chords.',
  'Wait for the resonance to clear. Sing the opening line inwardly.',
  'Set the triplet pulse before you play. Keep the first chord short.',
  'Leave room for the last descent. Take your time before leaving the piano.',
];
export default function Recital({ plan, now }: { plan: Programme; now: number }) {
  const { settings } = useProgressStore();
  const { final, finished, next } = plan;
  return (
    <div className="dp-stack">
      <section className="dp-hero" style={artwork(programme[4]!.id)}>
        <small>Final recital · Six works</small>
        <h2>{finished ? 'Programme complete' : 'One uninterrupted set'}</h2>
        <p>
          {finished
            ? 'Your six works are ready for a concert-readiness check. Confirm your programme and see which evidence to collect next.'
            : next
              ? 'Plan your transitions now. Finish the nine works before logging the full recital.'
              : 'Invite a listener. Play the whole programme on two different days, with a teacher at one performance.'}
        </p>
        <div className="dp-actions">
          {next && (
            <a className="action primary" href={studioUrl(next.work.id)}>
              Continue course <Icon name="arrow" size={15} />
            </a>
          )}
          <button onClick={() => window.print()}>Print programme</button>
          <a
            className={finished ? 'action primary' : 'text-link'}
            href="#/concert?diploma"
          >
            {finished ? 'Check concert readiness' : 'Assess this recital'} →
          </a>
        </div>
      </section>
      <section className="dp-card dp-stack dp-programme">
        <h2>Recital programme</h2>
        <p>
          Rehearse each ending into the next opening. On the day, keep going through
          slips. Time the music, excluding pauses between works.
        </p>
        {programme.map((w, i) => {
          const meta = piece(w.id);
          const intent = settings.diploma?.intentions?.[w.id];
          return (
            <a key={w.id} href={studioUrl(w.id) + '&step=shape'}>
              <b>{i + 1}</b>
              <div>
                <small>
                  {meta.composer} · {meta.reference}
                </small>
                <strong>{w.name}</strong>
                {intent && <p>{intent}</p>}
                <p className="dp-cue">{transitions[i]}</p>
              </div>
              <Icon
                name={plan.pieces.find((p) => p.work === w)!.done ? 'check' : 'next'}
                size={16}
              />
            </a>
          );
        })}
      </section>
      {!next && (
        <section className="dp-card dp-stack">
          <p>
            {Math.min(2, final.days)} / 2 controlled performances ·{' '}
            {final.teacher ? 'Teacher feedback logged' : 'Include your teacher'}
          </p>
          {final.last && <p className="dp-callout">Last time · {final.last.note}</p>}
          <Review now={now} />
          <History history={final.history} />
        </section>
      )}
    </div>
  );
}
