import { useMemo } from 'react';
import { useProgressStore } from '../store/index.ts';
import { usePracticeTime } from '../journey/usePracticeTime.ts';
import { collection } from './library.ts';

export function useCollection() {
  const {
    settings: { firstSession, songGoal },
    sessions,
    recentReps,
  } = useProgressStore();
  const now = usePracticeTime();
  return useMemo(
    () => ({
      now,
      ...collection(firstSession?.profile, recentReps, sessions, now, songGoal),
    }),
    [firstSession, now, recentReps, sessions, songGoal]
  );
}
