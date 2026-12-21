import { afterEach, describe, expect, it, vi } from 'vitest';
import { session } from '../audio/index.ts';
import { practice } from '../drills/practice.ts';
import { DailyFlow } from './flow.ts';
import {
  Rehearsal,
  accompaniment,
  clipLength,
  demonstration,
  music,
  seconds,
  sideBySide,
  takeaway,
  variations,
  type Focus,
  type Take,
} from './music.ts';

afterEach(() => vi.restoreAllMocks());

function focusOn(skill: Focus = 'keys', gentle = false) {
  const flow = new DailyFlow(10, skill, true, gentle);
  flow.begin(100);
  flow.next();
  flow.next();
  return flow;
}

function tap(flow: DailyFlow, pitch: number, ts = flow.clock) {
  flow.key({ pitch, down: true, ts });
  flow.key({ pitch, down: false, ts: ts + 75 });
}

function pass(flow: DailyFlow) {
  flow.cues
    .flatMap((cue) => cue.keys)
    .forEach((pitch, i) => tap(flow, pitch, flow.clock + 90 * i));
  flow.tick(flow.clock + 1200);
}

describe('daily practice clock', () => {
  it.each([3, 10] as const)(
    'moves hands-free through the %i minute plan, leaving the recap open',
    (minutes) => {
      const flow = new DailyFlow(minutes, 'keys', true, false);
      expect(seconds[minutes].reduce((a, b) => a + b)).toBe(minutes * 60);
      flow.begin(0);
      const seen = new Set([0]);
      for (let t = 1000; t <= minutes * 60_000; t += 1000) {
        flow.tick(t);
        seen.add(flow.stage);
        if (!flow.feedback) tap(flow, flow.target.keys[0]!);
      }
      expect(flow.paused).toBe(false);
      expect([...seen]).toEqual([0, 1, 2, 3, 4, 5]);
      expect(flow.activeMs).toBeLessThan(minutes * 60_000);
      expect(flow.latest).toBeTruthy();
      expect(flow.first).toBeTruthy();
    }
  );

  it('pauses on inactivity or a sleeping clock and never charges the pause', () => {
    const flow = new DailyFlow(10, 'keys', true, false);
    flow.begin(0);
    for (let t = 1000; t <= 46000; t += 1000) flow.tick(t);
    expect(flow.paused).toBe(true);
    flow.tick(88000);
    tap(flow, 60);
    expect(flow.hand.cursor).toBe(0);
    flow.resume(90000);
    flow.tick(91500);
    expect(flow.activeMs).toBe(46500);
    flow.tick(120000);
    expect(flow.paused).toBe(true);
    expect(flow.activeMs).toBe(46500);
  });

  it('allows finishing the phrase in progress without extending indefinitely', () => {
    const flow = focusOn();
    flow.elapsed = flow.budget - 10;
    tap(flow, 60);
    flow.tick(150);
    expect(flow.stage).toBe(2);
    flow.tick(4150);
    flow.tick(8150);
    expect(flow.stage).toBe(3);
  });

  it('keeps preview entirely out of scheduled practice even when completed', () => {
    const end = vi.spyOn(practice, 'end');
    const review = vi.spyOn(practice, 'dailyReview');
    const flow = focusOn();
    pass(flow);
    flow.pause();
    flow.finish();
    flow.close();
    expect(flow.done).toBe(true);
    expect(flow.latest).toBeNull();
    expect(flow.summary).toContain('Listen back');
    expect(review).not.toHaveBeenCalled();
    expect(end).not.toHaveBeenCalled();
  });
});

describe('coaching and ungraded rehearsal', () => {
  it('holds shared notes through a connected C to Am change, including overlapping attacks', () => {
    const hand = new Rehearsal();
    const [c, am] = music.chords.cues;
    expect(c!.keys).toEqual([60, 64, 67]);
    expect(am!.keys).toEqual([60, 64, 69]);
    for (const pitch of c!.keys) hand.play({ pitch, down: true, ts: 100 }, c!, false);
    expect(hand.cursor).toBe(1);
    expect(hand.play({ pitch: 69, down: true, ts: 600 }, am!, false)).toBe(false);
    expect(hand.play({ pitch: 67, down: false, ts: 650 }, am!, false)).toBe(true);
    expect(hand.cursor).toBe(2);
    expect(hand.take().notes[2]!.duration).toBeCloseTo(0.55);
    expect(hand.corrections).toBe(0);
    expect(hand.take().notes[0]!.duration).toBeGreaterThan(0.5);
  });

  it('supports tapping chords one key at a time only in preview', () => {
    const cue = music.chords.cues[0]!;
    for (const preview of [false, true]) {
      const hand = new Rehearsal();
      for (const pitch of cue.keys) {
        hand.play({ pitch, down: true, ts: 100 }, cue, preview);
        hand.play({ pitch, down: false, ts: 200 }, cue, preview);
      }
      expect(hand.cursor).toBe(preview ? 1 : 0);
    }
  });

  it('isolates the difficult change and offers a familiar reset if still stuck', () => {
    const flow = focusOn();
    tap(flow, 60);
    tap(flow, 64);
    for (let i = 0; i < 3; i++) tap(flow, 63);
    expect(flow.task).toBe('pair');
    expect(flow.cues).toEqual(music.keys.cues.slice(1, 3));
    tap(flow, 62);
    tap(flow, 62);
    expect(flow.task).toBe('rest');
    pass(flow);
    expect(flow.task).toBe('original');
    expect(flow.first).toBeNull();
    pass(flow);
    expect(flow.first?.corrections).toBe(0);
  });

  it('fades key guides, adds a variation, then retests the same phrase', () => {
    const flow = focusOn('chords');
    tap(flow, 62);
    pass(flow);
    const before = flow.first!;
    pass(flow);
    pass(flow);
    expect(flow.hints).toBe(false);
    pass(flow);
    pass(flow);
    expect(flow.task).toBe('stretch');
    expect(flow.cues).toEqual(variations.chords.cues);
    flow.next();
    flow.next();
    expect(flow.cues).toBe(music.chords.cues);
    pass(flow);
    expect(flow.first).toBe(before);
    expect(flow.summary).toContain('without an extra note');
    expect(flow.nextVariation).toBe(true);
    const next = new DailyFlow(10, flow.focus, true, false, flow.nextVariation);
    expect(next.piece.cues).toEqual(variations.chords.cues);
    expect(new DailyFlow(10, flow.focus, true, true, flow.nextVariation).piece).toEqual(
      music.chords
    );
    const clips = sideBySide(before, flow.latest!);
    expect(clips[before.notes.length]!.at).toBeCloseTo(clipLength(before.notes) + 0.85);
    expect(flow.latest!.notes[0]!.at).toBe(0);
  });

  it('keeps a slower return session familiar', () => {
    const flow = focusOn('rhythm', true);
    for (let i = 0; i < 3; i++) pass(flow);
    expect(flow.bpm).toBeLessThan(72);
    expect(flow.task).toBe('original');
  });

  it('uses timing rather than speed as the evidence for a pulse exercise', () => {
    const take = (onsets: number[]): Take => ({
      assisted: true,
      corrections: 0,
      spanMs: onsets[3]! * 1000,
      notes: onsets.map((at) => ({ at, pitch: 60, duration: 0.52 })),
    });
    const rushed = take([0, 0.3, 1.1, 1.5]);
    const steady = take([0, 0.5, 1, 1.5]);
    expect(takeaway(rushed, steady, true, 'rhythm')).toContain('evenly spaced');
    expect(takeaway(rushed, steady, true, 'touch')).toContain('fewer gaps');
    expect(takeaway(null, null, false, 'keys')).not.toContain('You played');
  });
});

describe('play along', () => {
  it('mutes in place and stays in the loop until released', () => {
    const flow = focusOn();
    const play = vi
      .spyOn(session, 'playClip')
      .mockReturnValue({ startsAtMs: 3400, endsAtMs: 9900 });
    const mute = vi.spyOn(session, 'setClipMuted');
    flow.next();
    expect(flow.countIn).toBe(true);
    flow.tick(3500);
    tap(flow, 60);
    flow.tick(5200);
    expect(flow.cursor).toBe(1);
    flow.toggleBacking();
    expect(mute).toHaveBeenCalledWith(true);
    expect(play).toHaveBeenCalledTimes(1);
    expect(flow.cursor).toBe(1);
    flow.toggleExtra();
    flow.elapsed = flow.budget + 9000;
    flow.tick(5600);
    expect(flow.stage).toBe(3);
    flow.toggleExtra();
    flow.tick(5800);
    expect(flow.stage).toBe(4);
  });

  it('keeps all six musical parts within the keyboard and in time with the learner', () => {
    for (const { cues } of [...Object.values(music), ...Object.values(variations)]) {
      const demo = demonstration(cues, 60);
      const backing = accompaniment(cues, 60, 2);
      expect(demo.every((n) => n.pitch >= 60 && n.pitch <= 96)).toBe(true);
      expect(backing.every((n) => n.pitch >= 36 && n.pitch < 60)).toBe(true);
      expect(backing.map((n) => n.at)).toEqual(
        Array.from({ length: 16 }, (_, i) => i / 2)
      );
    }
  });
});
