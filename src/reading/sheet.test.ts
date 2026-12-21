import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { notate, sourceOf } from '../exam/notate.ts';
import { songIds } from '../song/catalog.ts';
import { levels } from './levels.ts';
import { arrangement, compose, type Page } from './music.ts';
import Sheet from './Sheet.tsx';

const draw = (page: Page) =>
  renderToStaticMarkup(createElement(Sheet, { score: arrangement(page), bar: 0 }));

it('draws every reading level', () => {
  for (const level of levels)
    for (let n = 0; n < 4; n++) expect(draw(compose(level, n * 997))).toContain('<svg');
});

// In groups, so one slow machine or one long score can't time out the rest.
const size = 20;
const groups = Array.from({ length: Math.ceil(songIds.length / size) }, (_, n) =>
  songIds.slice(n * size, (n + 1) * size)
);

describe('real passages', () => {
  let total = 0;
  it.each(groups.map((ids, n) => [n + 1, ids] as const))(
    'group %i can be written out and drawn',
    (_, ids) => {
      let drawn = 0;
      for (const id of ids) {
        const source = sourceOf(id);
        // The first passage that can be written out, looking from a quarter in.
        for (let from = Math.floor(source.bars / 4); from + 4 <= source.bars; from++) {
          const passage = notate(id, from, 4, source);
          if (!passage) continue;
          expect(draw(passage.page)).not.toMatch(/NaN|undefined/);
          drawn++;
          break;
        }
      }
      expect(drawn).toBeGreaterThan(0);
      total += drawn;
    }
  );

  it('covers a good share of the library', () => {
    expect(total).toBeGreaterThan(120);
  });
});

it('tells 2/4 from 6/8', () => {
  const compound = levels.find((l) => l.id === 'compound')!;
  const page = compose(compound, 5);
  expect(draw(page)).toContain('6/8');
  expect(draw({ ...page, unit: 4, meter: 2, marks: [] })).toContain('2/4');
});
