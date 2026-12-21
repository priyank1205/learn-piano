import Icon from '../Icon.tsx';
import { artwork, songUrl, type SongId } from './catalog.ts';
import { useCollection } from './useCollection.ts';
import './link.css';

export default function SongLink({ recommendation }: { recommendation?: SongId }) {
  const { featured: primary, entries } = useCollection();
  const featured =
    !primary.goal &&
    (primary.status === 'New' || primary.course?.finished || primary.path.resting)
      ? (entries.find((e) => e.id === recommendation) ?? primary)
      : primary;
  const { song, id, goal, status, detail } = featured;
  const browse = !goal && status === 'New';
  return (
    <a
      className="song-link"
      href={
        browse
          ? '#/songs'
          : songUrl(id) +
            (featured.course && !featured.inCourse && status !== 'New'
              ? '&edition=easy'
              : '')
      }
      style={artwork(id)}
    >
      <span className="song-art" aria-hidden="true" />
      <span>
        <strong>{song.title}</strong>
        <small>
          {goal ? 'Your dream song' : browse ? song.level : status} · {detail}
        </small>
      </span>
      <span>
        {browse ? 'Explore songs' : status === 'Learning' ? 'Continue' : 'Open song'}{' '}
        <Icon name="arrow" size={16} />
      </span>
    </a>
  );
}
