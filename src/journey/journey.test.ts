import { describe, expect, it } from 'vitest';
import { DailyFlow } from '../daily/flow.ts';
import { music, Rehearsal, variations, type Focus } from '../daily/music.ts';
import { freshRun, skills } from '../first/profile.ts';
import { nodeProgress } from '../schedule/mastery.ts';
import type { SessionRow } from '../store/types.ts';
import { dailyPlan, introduction, pieceFor, recordings } from './plan.ts';
import {
  arrangement,
  milestone,
  phraseGroups,
  references,
  skillMap,
  weekStory,
} from './insights.ts';

// Local time. The 7th and 14th are Mondays.
const day = (date: number, hour = 18) => new Date(2026, 11, date, hour).getTime();
const now = day(13);
function row(
  date: number,
  span = 3000,
  skill: Focus = 'chords',
  alternate = false
): SessionRow {
  const hand = new Rehearsal();
  pieceFor(skill, alternate).cues.forEach((cue, i) => {
    const ts = (i * span) / 3;
    for (const pitch of cue.keys) hand.play({ pitch, ts, down: true }, cue, false, false);
    for (const pitch of cue.keys) hand.release(pitch, ts + 230);
  });
  const latest = hand.take();
  return {
    id: 'session-' + date,
    startTs: day(date),
    endTs: day(date) + 580000,
    durationMin: 9.6,
    plannedBudgetMin: 10,
    mode: 'scheduled',
    returnMode: 'normal',
    nodeIds: [],
    trackMinutes: {},
    reps: 0,
    correct: 0,
    rollingAccuracy: 0,
    daily: {
      focus: skills[skill],
      phrases: 8,
      nextVariation: !alternate,
      activeMs: 580000,
      takeaway: '',
      next: '',
      performance: { skill, alternate, first: { ...latest, assisted: true }, latest },
    },
  };
}

function beginRecall(history: SessionRow[]) {
  const plan = dailyPlan(undefined, [], history, now);
  const flow = new DailyFlow(
    3,
    plan.focus,
    true,
    plan.gentle,
    plan.alternate,
    plan.recall
  );
  flow.begin(0);
  return flow;
}

function repeat(flow: DailyFlow) {
  for (const [i, pitch] of flow.cues.flatMap((c) => c.keys).entries()) {
    flow.key({ pitch, down: true, ts: i * 150 });
    flow.key({ pitch, down: false, ts: i * 150 + 100 });
  }
}

describe('practice across days', () => {
  it('keeps legacy sessions readable without inventing a performance', () => {
    const legacy = row(12);
    delete legacy.daily!.performance;
    const empty = row(13);
    empty.daily!.phrases = 0;
    expect(recordings([legacy, empty])).toEqual([]);
    const plan = dailyPlan(undefined, [], [legacy, empty], now);
    expect(plan.recall).toBeUndefined();
    expect(plan.alternate).toBe(true);
  });
  it('recalls the right phrase after midnight and skips a second check on the same day', () => {
    const previous = row(12);
    previous.startTs = day(12, 23);
    expect(dailyPlan(undefined, [], [previous], day(12, 23)).recall).toBeUndefined();
    const plan = dailyPlan(undefined, [], [previous], day(13, 0));
    expect(plan.recall?.yesterday).toBe(true);
    expect(introduction(plan)).toContain('C → Am/C');
    expect(plan.recall?.cues).toEqual(music.chords.cues.slice(0, 2));
  });
  it('retains the new variation after successful recall without recording a graded answer or a first take', () => {
    const flow = beginRecall([row(12)]);
    expect(flow.hints).toBe(false);
    repeat(flow);
    expect(flow.recalled).toMatchObject({
      outcome: 'independent',
      sourceId: 'session-12',
    });
    expect(flow.phrases).toBe(1);
    flow.tick(1700);
    expect(flow.task).toBe('original');
    flow.next();
    flow.next();
    expect(flow.piece).toBe(variations.chords);
    expect(flow.first).toBeNull();
  });
  it.each(['lights', 'listen', 'wait', 'miss'])(
    'returns to the familiar phrase after help (%s)',
    (reason) => {
      const flow = beginRecall([row(12)]);
      if (reason === 'lights') {
        flow.toggleHints();
        flow.toggleHints();
      }
      if (reason === 'listen') flow.hear();
      if (reason === 'wait') {
        flow.tick(4000);
        flow.tick(8000);
        expect(flow.hints).toBe(true);
      }
      if (reason === 'miss') flow.key({ pitch: 62, ts: 0, down: true });
      repeat(flow);
      expect(flow.recalled?.outcome).toBe('guided');
      flow.pause();
      flow.resume(18000);
      expect(flow.task).toBe('original');
      expect(flow.piece).toBe(music.chords);
      expect(flow.bpm).toBeLessThan(72);
    }
  );
  it('offers a fresh start without awarding a phrase for a missed or skipped opening', () => {
    const flow = beginRecall([row(12)]);
    for (let i = 0; i < 3; i++) flow.key({ pitch: 62, ts: i * 100, down: true });
    expect(flow.recalled?.outcome).toBe('retry');
    expect(flow.phrases).toBe(0);
    flow.tick(2000);
    expect(flow.cues.map((c) => c.label)).toEqual(['C4', 'D4']);
    const skipped = beginRecall([row(12)]);
    skipped.next();
    expect(skipped.recalled).toBeUndefined();
  });
  it('chooses a clean familiar variation after a long break and starts it with guides', () => {
    const missed = row(4);
    missed.daily!.performance!.latest!.corrections = 2;
    const flow = beginRecall([row(2, 3000, 'ear', true), missed]);
    expect(flow.gentle).toBe(true);
    expect(flow.hints).toBe(true);
    expect(flow.piece).toBe(variations.ear);
    expect(flow.recall?.sourceId).toBe('session-2');
    repeat(flow);
    expect(flow.recalled?.outcome).toBe('guided');
  });
  it('rotates focus only after both versions on different days, keeping note-finding accessible', () => {
    expect(
      dailyPlan(undefined, [], [row(11), row(12, 3000, 'chords', true)], now).focus
    ).not.toBe('chords');
    expect(
      dailyPlan(undefined, [], [row(12), row(12, 3000, 'chords', true)], now).focus
    ).toBe('chords');
    expect(
      dailyPlan(
        { ...freshRun(), answers: { keys: 'Exploring' } },
        [],
        [row(11, 2000, 'keys'), row(12, 2000, 'keys', true)],
        now
      ).focus
    ).toBe('keys');
  });
});

describe('listening history and weekly evidence', () => {
  it('keeps versions apart and exposes the first take, last week and this session after a round trip', () => {
    const history = JSON.parse(
      JSON.stringify([row(2), row(6), row(7, 3000, 'chords', true), row(12)])
    ) as SessionRow[];
    const groups = phraseGroups(recordings(history));
    expect(groups.map((g) => g.length)).toEqual([3, 1]);
    const choices = references(groups[0]!, now);
    expect(choices.slice(0, 3).map((r) => [r.label, r.ts])).toEqual([
      ['First session', day(2)],
      ['Last week', day(6)],
      ['This session', day(12)],
    ]);
    expect(choices.some((o) => o.take === groups[0]!.at(-1)!.final)).toBe(false);
    expect(references(groups[1]!, now)).toHaveLength(1);
  });
  it('allows listening to a single saved excerpt with no comparison', () => {
    const only = row(13);
    only.daily!.performance!.latest = null;
    expect(references(recordings([only]), now)).toEqual([]);
  });
  it('reports median time reduction from comparable clean takes on separate days', () => {
    const history = [
      row(1, 4900),
      row(6, 5100),
      row(8, 14000),
      row(8, 2900),
      row(11, 3100),
    ];
    const story = weekStory(recordings(history), history, now);
    expect(story.headline).toContain('40% less time');
    expect(story.detail).toContain('5.0s last week to 3.0s this week');
  });
  it.each([
    'assistance',
    'variation',
    'corrections',
    'duplicate day',
    'another skill',
    'partial',
  ])('withholds a percentage with incomparable takes (%s)', (reason) => {
    const odd = row(12);
    const take = odd.daily!.performance!.latest!;
    if (reason === 'assistance') take.assisted = true;
    if (reason === 'variation') odd.daily!.performance!.alternate = true;
    if (reason === 'corrections') take.corrections = 1;
    if (reason === 'duplicate day') odd.startTs = day(8, 20);
    if (reason === 'another skill') odd.daily!.performance!.skill = 'ear';
    if (reason === 'partial') odd.daily!.performance!.latest = null;
    const history = [row(1, 5000), row(6, 5000), row(8), odd];
    expect(weekStory(recordings(history), history, now).headline).not.toContain('%');
  });
  it('offers an arrangement only for a complete clean chord phrase', () => {
    const [chords, ear] = recordings([row(6), row(12, 3000, 'ear')]);
    const notes = arrangement(chords!)!;
    expect(notes.every((n) => n.pitch >= 36 && n.pitch <= 96)).toBe(true);
    expect(notes.some((n) => n.pitch > 72)).toBe(true);
    expect(arrangement(ear!)).toBeNull();
    chords!.final.corrections++;
    expect(arrangement(chords!)).toBeNull();
  });
  it('keeps listening examples separate and only calls an unaided echo playing by ear', () => {
    const group = recordings([row(11, 3000, 'ear')]);
    const example = milestone(group)!;
    expect(example.notes.some((n) => n.pitch < 60)).toBe(true);
    expect(group[0]!.final.notes).toHaveLength(4);
    group[0]!.final.assisted = true;
    expect(milestone(group)).toBeNull();
    expect(milestone(recordings([row(11, 3000, 'touch')]))?.heading).toContain('melody');
    expect(milestone(recordings([row(11, 3000, 'rhythm')]))?.heading).toContain('taps');
  });
  it('shows a reliable unaided pattern without converting it into drill mastery', () => {
    const rows = recordings([row(11), row(12)]);
    const map = skillMap(undefined, [], rows, nodeProgress(new Map()), 'chords');
    expect(map[0]?.status).toBe('Played without guides');
    expect(map[0]?.node.mastered).toBe(0);
  });
  it('separates practice from mastery, ignores preview results and recognises assessed strengths', () => {
    const progress = nodeProgress(new Map());
    const run = { ...freshRun(), answers: { keys: 'Fluent' as const } };
    const map = skillMap(run, [], recordings([row(12)]), progress, 'chords');
    expect(map).toHaveLength(6);
    expect(map[0]?.status).toBe('Developing');
    expect(map.find((n) => n.skill === 'keys')?.status).toBe('Fluent');
    expect(
      skillMap({ ...run, preview: true }, [], [], progress, 'chords').find(
        (n) => n.skill === 'keys'
      )?.status
    ).toBe('To explore');
  });
});
