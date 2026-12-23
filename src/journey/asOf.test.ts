import { expect, it } from 'vitest';
import type { SessionRow } from '../store/types.ts';
import { asOf } from './usePracticeTime.ts';

it('counts a take saved after the clock last moved, even mid-session', () => {
  const running = { endTs: null, studies: [{ ts: 900 }, { ts: 1500 }] };
  const rows = [running as unknown as SessionRow];
  expect(asOf(1000, rows)).toBe(1500);
  expect(asOf(2000, rows)).toBe(2000);
  expect(asOf(1000, [])).toBe(1000);
});
