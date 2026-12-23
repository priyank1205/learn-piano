import { useEffect, useState } from 'react';
import type { SessionRow } from '../store/types.ts';

export function usePracticeTime() {
  const [now, setNow] = useState(Date.now);
  // The app may be left open across the late practice hour or a new day. Work
  // saved a moment ago has to count by the time another page shows it.
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const minute = window.setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    window.addEventListener('hashchange', refresh);
    return () => {
      window.clearInterval(minute);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('hashchange', refresh);
    };
  }, []);
  return now;
}

/** The clock above moves once a minute. A take saved since then has to count
 * at once, including inside a daily session that is still running. */
export function asOf(now: number, rows: readonly SessionRow[]) {
  const last = rows.at(-1);
  return Math.max(now, last?.endTs ?? 0, last?.studies?.at(-1)?.ts ?? 0);
}
