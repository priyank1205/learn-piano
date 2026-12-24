// How long this usually takes. UK exam boards publish a total qualification time
// for every grade: 60 hours for Grade 1, then 90, 120, 150, 180, 220, 270 and 320
// (University of West London, Music Grades specification). Grade 8 is about RCM
// Level 10, so the ten levels are spread over the same 1,410 hours.
const grades = [60, 90, 120, 150, 180, 220, 270, 320];
const upTo = (level: number) => {
  const at = (level * grades.length) / 10;
  return grades.reduce((sum, h, i) => sum + h * Math.max(0, Math.min(1, at - i)), 0);
};
/** Typical hours of practice for one RCM level. */
export const levelHours = (level: number) => upTo(level) - upTo(level - 1);
export const hoursFor = (levels: Iterable<number>) =>
  Math.round([...new Set(levels)].reduce((sum, l) => sum + levelHours(l), 0) / 10) * 10;
export function yearsText(hours: number, minutes: number, days: number) {
  const years = hours / ((minutes / 60) * days * 52);
  return years < 0.9
    ? 'about ' + Math.max(1, Math.round(years * 12)) + ' months'
    : years < 1.25
      ? 'about a year'
      : 'about ' + (years < 4 ? Math.round(years * 2) / 2 : Math.round(years)) + ' years';
}
