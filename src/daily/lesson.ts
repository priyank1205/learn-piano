import { createContext, useContext, useEffect } from 'react';
import type { LessonPick, Outcome } from './coach.ts';
import type { StudyAttempt } from '../curriculum/progress.ts';
import type { NormalizedEvent } from '../midi.ts';

export type WriteStudy = (
  attempt: StudyAttempt,
  events: NormalizedEvent[],
  origin: number
) => Promise<string>;
export interface DailyLesson {
  pick: LessonPick;
  preview: boolean;
  write: WriteStudy;
  record: (outcome: Outcome) => void;
  leave: () => void;
  pause: (value: boolean) => void;
  saving: (value: boolean) => void;
}
export const LessonContext = createContext<DailyLesson | undefined>(undefined);
export const useDailyLesson = () => useContext(LessonContext);
export function useLessonSaving(saving: boolean) {
  const daily = useDailyLesson();
  useEffect(() => {
    if (!daily || !saving) return;
    daily.saving(true);
    return () => daily.saving(false);
  }, [daily, saving]);
}
export function useLessonPause(paused: boolean) {
  const daily = useDailyLesson();
  useEffect(() => {
    if (!daily || !paused) return;
    daily.pause(true);
    return () => daily.pause(false);
  }, [daily, paused]);
}
