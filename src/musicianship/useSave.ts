import { useRef, useState } from 'react';
import { store } from '../store/index.ts';
import type { State } from './plan.ts';

export function useSave() {
  const lock = useRef(false);
  const [pending, set] = useState(false);
  const [error, fail] = useState('');
  async function save(
    update: (s: State | undefined, stamp: number) => State,
    after?: () => void
  ) {
    if (lock.current) return;
    lock.current = true;
    set(true);
    fail('');
    try {
      await store.writeSettings({
        musicianship: update(store.settings.musicianship, Date.now()),
      });
      after?.();
    } catch {
      fail('Couldn’t save on this device. Try again before leaving the page.');
    } finally {
      lock.current = false;
      set(false);
    }
  }
  return { pending, error, save };
}
