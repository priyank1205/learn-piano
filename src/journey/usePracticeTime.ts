import { useEffect, useState } from 'react';

export function usePracticeTime() {
  const [now, setNow] = useState(Date.now);
  // The app may be left open across the late practice hour or a new day.
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const minute = window.setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(minute);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  return now;
}
