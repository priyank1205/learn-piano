import { session } from '../audio/index.ts';
import { store } from '../store/index.ts';
import { planDay } from './schedule.ts';

// Request audio in the click gesture, only for sessions that actually use it.
export function startToday(minutes?: number) {
  const day = planDay(
    {
      settings: store.settings,
      rows: store.sessions,
      reps: store.recentReps,
      now: Date.now(),
    },
    { minutes }
  );
  if (day.mode === 'timed') void session.start();
}
