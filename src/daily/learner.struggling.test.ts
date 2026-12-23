import { it } from 'vitest';
import { reachesTheEnd } from './learner.ts';

it('takes a struggling learner to the end on the daily plan alone', () => {
  reachesTheEnd('struggling');
}, 60000);
