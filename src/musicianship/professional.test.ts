import { expect, it } from 'vitest';
import { planDay, adjust } from '../daily/schedule.ts';
import { historyLog } from '../history/log.ts';
import { DEFAULT_SETTINGS } from '../store/types.ts';
import { briefs } from './briefs.ts';
import { model, type Take } from './music.ts';
import type { State } from './plan.ts';
import {
  answer,
  assess,
  briefUrl,
  deliver,
  finishSession,
  keepSession,
  material,
  openSession,
  professionalPlan,
  step,
  submit,
  versionUrl,
  type Session,
} from './professional.ts';

const b = briefs[0]!;
const day = (n = 0) => new Date(2026, 9, 20 + n, 10).getTime();
const start = (s?: State, n = 0) => openSession(s, b, day(n));
function play(d: Session) {
  const p = material(d);
  const take = (style: 'short' | 'sing'): Take => ({
    screen: false,
    matched: true,
    notes: model(p.reading, style).filter((n) => n.gain === 0.89),
  });
  let w = answer({ ...d, heard: true }, p.answer);
  w = submit({ ...w, analysed: true }, 'short', take('short'));
  w = submit(w, 'sing', take('sing'));
  w = submit(
    { ...w, heardA: true, heardB: true, prefer: 'sing', why: 'The vowels carry.' },
    'echo',
    {
      screen: false,
      matched: true,
      rhythm: 4,
      notes: model(p.adapted, 'solo'),
    }
  );
  const notes = model(p.writing, 'solo');
  notes.at(-2)!.pitch = notes.at(-1)!.pitch + (d.transfer ? -2 : 2);
  w = submit({ ...w, accepted: true }, 'live', { timed: true, screen: false, notes });
  expect(w.feedback).toBeUndefined();
  return deliver({ ...w, replayed: true }, 'clear')!;
}

it('resumes after interruption, remembers corrections, and requires actual listening and reflection', () => {
  const fresh = start();
  const a = material(fresh).answer;
  expect(answer(fresh, a).guess).toBeUndefined();
  const mistake = answer({ ...fresh, heard: true }, (a + 1) % 3);
  const state = keepSession({ active: true }, mistake);
  const draft = start(state, 1);
  expect(draft).toEqual(mistake);
  const w = play(draft);
  expect(assess(w, []).checks).toEqual([false, true, true, true]);
  expect(step(w)).toBe(3);
  expect(deliver({ ...w, heardA: false }, 'clear')).toBeUndefined();
  expect(deliver({ ...w, why: ' ' }, 'clear')).toBeUndefined();
  expect(deliver({ ...w, replayed: false }, 'clear')).toBeUndefined();
  const result = finishSession(state, w);
  expect(result.active).toBe(true);
  expect(result.professional!.drafts?.[b.id]).toBeUndefined();
});

it('requires an earlier MIDI run, another day, a changed key and a changed passage', () => {
  const base = play(start());
  const state = finishSession(undefined, base);
  const rows = state.professional!.results![b.id]!;
  expect(rows[0]!.checks.every(Boolean)).toBe(true);
  expect(rows[0]!.independent).toBe(false);
  expect(assess(play(start(state)), rows).independent).toBe(false);
  const w = play(start(state, 1));
  expect(w.transfer).toBe(true);
  expect(w.key).not.toBe(base.key);
  expect(assess(w, rows).independent).toBe(true);
  expect(assess(w, [{ ...rows[0]!, key: w.key }]).independent).toBe(false);
  expect(assess(w, [{ ...rows[0]!, transfer: true }]).independent).toBe(false);
  expect(assess(w, [{ ...rows[0]!, midi: false }]).independent).toBe(false);
  const mixed = finishSession(state, { ...w, idea: { ...w.idea, screen: true } });
  expect(start(mixed, 2).transfer).toBe(false);
  expect(
    assess({ ...w, ts: day(2) }, mixed.professional!.results![b.id]!).independent
  ).toBe(false);
  expect(professionalPlan(finishSession(state, w), day(2)).count).toBe(1);
});

it('keeps guided attempts, unchanged timing, screen input and rhythm errors out of independent checks', () => {
  const base = finishSession(undefined, play(start()));
  const rows = base.professional!.results![b.id]!;
  const w = play(start(base, 1));
  for (const patch of [
    { revealed: true },
    { retried: true },
    { corrected: true },
    { tip: true },
    { sing: w.short },
    { adapted: { ...w.adapted, screen: true } },
    { adapted: { ...w.adapted, rhythm: 36 } },
    { idea: { ...w.idea, unreliable: true } },
    { idea: { ...w.idea, timed: false } },
    { idea: { ...w.idea, screen: true } },
    { reflect: 'revise' as const },
  ])
    expect(assess({ ...w, ...patch }, rows).independent).toBe(false);
  const wrong = submit({ ...w, adapted: undefined }, 'echo', w.short);
  expect(wrong.feedback).toBeTruthy();
  expect(submit(wrong, 'echo', w.adapted).retried).toBe(true);
  const assisted = finishSession(base, { ...w, revealed: true });
  expect(
    assess(play(start(assisted, 1)), assisted.professional!.results![b.id]!).independent
  ).toBe(false);
});

it('focuses a requested revision even when a screen reading supplied no MIDI evidence', () => {
  const w = play(start());
  const sketch = {
    ...w,
    short: { ...w.short, screen: true },
    sing: { ...w.sing, screen: true },
  };
  const review = assess({ ...sketch, reflect: 'revise' }, []);
  expect(review.focus).toBe(3);
  expect(review.cue).toBe(material(w).tip);
  expect(review.independent).toBe(false);
  expect(assess({ ...sketch, revealed: true }, []).focus).toBe(2);
});

it('preserves the first idea through revisions and puts the latest three playable versions in history', () => {
  const w = play(start());
  const next = submit(w, 'live', w.idea);
  expect(next.firstIdea).toBe(w.idea);
  expect(next.replayed).toBe(false);
  let state: State = {};
  for (let n = 0; n < 4; n++) state = finishSession(state, play(start(state, n)));
  const items = historyLog(
    { ...DEFAULT_SETTINGS, firstRunAt: day(-50), musicianship: state },
    [],
    [],
    day(4)
  )
    .flatMap((v) => v.items)
    .filter((i) => i.area === 'musicianship');
  expect(items).toHaveLength(4);
  expect(items.filter((i) => i.take)).toHaveLength(3);
  expect(items[0]?.href).toBe(versionUrl(b, day(3)));
  expect(items[0]?.take?.notes).toHaveLength(12);
  expect(items[3]?.href).toBe(briefUrl(b));
  expect(items[0]?.note).toBe(w.why);
});

it('continues a brief in the daily coach, respects time and opt-outs, and offers a piece after both briefs', () => {
  const session = keepSession({ active: true }, { ...start(), heard: true });
  function task(musicianship: State, n: number, minutes = 10, rest = false) {
    return planDay(
      {
        settings: {
          ...DEFAULT_SETTINGS,
          firstRunAt: day(-50),
          musicianship,
          coach: adjust(undefined, day(n), { rest }),
        },
        now: day(n),
        rows: [],
        reps: [],
      },
      { minutes }
    ).lead;
  }
  expect(task(session, 0)?.href).toBe(briefUrl(b));
  expect(task(session, 0, 3)).toBeUndefined();
  expect(task(session, 0, 10, true)).toBeUndefined();
  expect(task({ ...session, active: false }, 0)).toBeUndefined();
  const declined = keepSession(
    { active: true, professional: { selected: false } },
    start()
  );
  expect(task(declined, 0)?.href).toContain('?study=');
  const state = finishSession(session, play(start()));
  expect(task(state, 0)).toBeUndefined();
  expect(task(state, 1)?.href).toBe(briefUrl(b));
  const results = state.professional!.results!;
  const pair = {
    ...state,
    professional: {
      ...state.professional,
      results: { ...results, [briefs[1]!.id]: results[b.id]! },
    },
  };
  expect(task(pair, 1)?.href).toBe('#/musicianship?application=1');
});
