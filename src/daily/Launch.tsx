import { useEffect, useState } from 'react';
import { store } from '../store/index.ts';
import { begin, destination, type DayPlan } from './schedule.ts';

// Save the handoff before changing routes. Replacing the temporary launch
// URL makes the browser's Back button return to the screen that started it.
export default function Launch({ day }: { day: DayPlan }) {
  const [request] = useState(day);
  const [failed, fail] = useState(false);
  useEffect(() => {
    const href = destination(request);
    const task = request.lead;
    if (!task || !href) return;
    const original = location.hash;
    let left = false;
    const frame = requestAnimationFrame(async () => {
      if (location.hash !== original) return;
      try {
        if (request.mode === 'focus')
          await store.writeSettings({
            coach: begin(store.settings.coach, Date.now(), task, request.total),
          });
        if (!left && original === location.hash) location.replace(href);
      } catch {
        if (!left) fail(true);
      }
    });
    return () => {
      left = true;
      cancelAnimationFrame(frame);
    };
  }, [request]);
  return (
    <main className="daily-loading">
      {failed ? (
        <>
          <p role="alert">
            Couldn’t save your starting point. Your practice history is unchanged.
          </p>
          <a className="action primary" href="#/daily">
            Return to today’s plan
          </a>
        </>
      ) : (
        <p role="status">Opening {request.title}…</p>
      )}
    </main>
  );
}
