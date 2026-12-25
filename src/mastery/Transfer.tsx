import { lazy, Suspense, useState } from 'react';
import { useProgressStore } from '../store/index.ts';
import { useMidiState } from '../midi.ts';
import { piece } from '../song/catalog.ts';
import { courses, isCourse } from '../song/course/plan.ts';
import { projectFor as techniqueProject } from '../technique/course.ts';
import { projectFor as soundProject } from '../musicality/course.ts';
import { repertoireTarget } from './repertoire.ts';
import { pieceCues, lessonUrl, skillUrl, type SkillProfile } from './skills.ts';
import Icon from '../Icon.tsx';
const BarRoom = lazy(() => import('../song/skills/BarRoom.tsx'));

type Props = { skill: SkillProfile; stage: number; now: number; play?: boolean };
export default function Transfer({ skill, stage, now, play }: Props) {
  const { settings, sessions } = useProgressStore();
  const { key, practice } = skill;
  const device = useMidiState();
  const [preview] = useState(!device.connectedInput);
  // Keep the passage fixed as progress from the open room is written.
  const [place] = useState(() =>
    key === 'technique'
      ? techniqueProject(practice.id)?.place
      : key === 'musicality'
        ? soundProject(practice.id)?.place
        : repertoireTarget(settings, sessions, now, stage + 1, 'keys', key, false).place
  );
  if (!place || skill.rest) return null;
  const href =
    key === 'technique'
      ? '#/portfolio?technique=' + encodeURIComponent(practice.id)
      : key === 'musicality'
        ? lessonUrl(key, practice.id) + '&piece'
        : skillUrl(key, stage) + '&apply';
  if (play && key !== 'technique' && key !== 'musicality') {
    const tempo =
      place.full && isCourse(place.song)
        ? courses[place.song].tempo
        : piece(place.song).tempo;
    const leave = () => {
      window.location.hash = skillUrl(key, stage);
    };
    return (
      <Suspense fallback={<p role="status">Opening the passage…</p>}>
        <BarRoom
          place={place}
          preview={preview}
          initial={key}
          reason={pieceCues[key]}
          leave={leave}
          backToFocus={leave}
          bpm={Math.max(36, Math.round(tempo * 0.6))}
        />
      </Suspense>
    );
  }
  const last =
    key === 'technique' || key === 'musicality'
      ? undefined
      : Object.values(settings.barPractice ?? {})
          .flatMap(({ point, work }) => {
            const e = work[key];
            return e && e.ts <= now ? [{ ...e, point }] : [];
          })
          .sort((a, b) => b.ts - a.ts)[0];
  return (
    <div className="fit-steps">
      <h2>Try it in a piece</h2>
      <p>{pieceCues[key]}</p>
      <a className="text-link" href={href}>
        {piece(place.song).title} · Bar {place.bar} <Icon name="arrow" size={16} />
      </a>
      {last && (
        <small className="fit-history">
          Last application · {piece(last.point.song).title}, bar {last.point.bar} ·{' '}
          {last.helped
            ? 'Used help'
            : last.misses
              ? 'Needed a correction'
              : key === 'improv'
                ? 'Played a variation'
                : 'Without help'}
        </small>
      )}
    </div>
  );
}
