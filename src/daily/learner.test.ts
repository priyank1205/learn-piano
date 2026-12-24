import { it } from 'vitest';
import { reachesTheEnd } from './learner.ts';

it('takes a steady learner to the end on the daily plan alone', () => {
  reachesTheEnd('steady');
}, 60000);
it('takes a returning learner to the end on the daily plan alone', () => {
  reachesTheEnd('returning');
}, 60000);
