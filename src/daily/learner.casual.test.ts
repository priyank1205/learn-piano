import { it } from 'vitest';
import { reachesTheEnd } from './learner.ts';

it('takes a casual learner to the end on the daily plan alone', () => {
  reachesTheEnd('casual');
}, 60000);
