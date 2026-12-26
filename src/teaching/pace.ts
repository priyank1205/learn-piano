// One suggested change at a time. The score and its pass threshold stay fixed.
export function faster(bpm: number, target: number) {
  return Math.min(target, bpm + Math.max(2, Math.min(6, Math.round(bpm * 0.08))));
}
export function easier(bpm: number) {
  return Math.max(24, bpm - Math.min(6, Math.max(2, Math.round(bpm * 0.1))));
}
