import Icon from '../Icon.tsx';
import { store } from '../store/index.ts';

/** Shown under a take whose notes were all off by about the same amount. That is
 * what a delay in the headphones looks like, so don't leave it at “late”. */
export default function LeanNote({ ms }: { ms?: number }) {
  if (ms === undefined) return null;
  return (
    <p className="lean-note">
      <span>
        Your notes were all about {Math.abs(ms)} ms {ms > 0 ? 'late' : 'early'}, very
        evenly. {ms > 0 ? 'That can be your sound arriving late, not your playing.' : ''}
        {store.settings.keyboard && ms > 0
          ? ' It may have changed since your last check.'
          : ''}
      </span>
      <a className="text-link" href="#/check">
        Check my keyboard · 1 min <Icon name="arrow" size={16} />
      </a>
    </p>
  );
}
