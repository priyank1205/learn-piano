import { pageOf, load } from '../lesson/score.ts';
import { firstRecital, isStageSong, piecePlan } from '../curriculum/stagePiece.ts';
import { stagePage } from '../curriculum/stageScore.ts';
import { isCourse } from '../song/course/plan.ts';
import { arrangement, type Score } from '../reading/music.ts';
import { timedFeedback, barOf } from '../reading/check.ts';
import type { Settings } from '../store/types.ts';
import type { Played } from '../exam/useStage.ts';
import type { Measurement, Target } from './plan.ts';

const scores = new Map<string, Promise<Score>>();
export function checkScore(t: Target) {
  let score = scores.get(t.key);
  if (!score) {
    score = read(t);
    scores.set(t.key, score);
    score.catch(() => scores.delete(t.key));
  }
  return score;
}
async function read(t: Target) {
  const { song, from, to, part } = t.selection;
  if (isCourse(song)) {
    await load(song);
    return arrangement(pageOf(song, from, to, t.work.title));
  }
  if (!isStageSong(song)) throw new Error('Unknown arrangement');
  const hand = part === 'right' ? 'treble' : 'both';
  const page = stagePage(song === 'first-snow' ? firstRecital : piecePlan(song), {
    from,
    to,
    part: hand,
    kind: 'check',
  });
  return arrangement(page, hand);
}
export function measure(
  t: Target,
  score: Score,
  played: Played,
  settings: Settings
): Measurement | undefined {
  const { take, events, origin, end } = played;
  const heard = events.filter(
    (e) => e.type === 'on' && e.ts >= origin - 180 && e.ts <= end
  );
  if (
    !heard.length ||
    !take.notes.length ||
    take.assisted ||
    new Set(heard.map((e) => e.portId)).size !== 1 ||
    end - origin + 1 < (score.study.beats * 60000) / t.bpm
  )
    return;
  const result = timedFeedback(score, t.bpm, origin, events, settings);
  return {
    take,
    accuracy: result.accuracy,
    pulse: result.pulse!,
    bar:
      result.trouble === undefined
        ? undefined
        : t.selection.from + barOf(score, result.trouble),
    skipped: !!result.skippedBar,
    cue: result.cue,
    device: heard[0]!.portId,
    shift: settings.keyboard?.shiftMs ?? 0,
    timingReliable: !heard.some((e) => e.tsSynthetic),
  };
}
