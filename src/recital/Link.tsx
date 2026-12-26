import type { Programme } from './plan.ts';
import { programmeUrl } from './programmes.ts';
import Icon from '../Icon.tsx';
import '../mastery/skills.css';

export default function ProgrammeLink({ programme: p }: { programme: Programme }) {
  return (
    <a className="fit-link" href={programmeUrl(p.index)}>
      <Icon name={p.done ? 'check' : 'song'} size={20} />
      <span>
        <strong>Perform complete pieces</strong>
        <small>
          {p.count} of {p.pieces.length} ready ·{' '}
          {p.next ? p.next.w.title + ' · ' + p.next.status : p.title}
        </small>
      </span>
      <Icon name="arrow" size={17} />
    </a>
  );
}
