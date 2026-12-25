export const rubric = {
  command: {
    title: 'Technical control',
    listen: 'Were the notes and articulations secure at a convincing performance tempo?',
    action: 'Secure the difficult join',
    drill:
      'Start a bar before the uncertain change. Play across it slowly with the intended fingering. Add one bar on each side before returning to tempo.',
    link: '#/technique',
  },
  pulse: {
    title: 'Pulse & timing',
    listen: 'Did the underlying pulse stay clear through rubato, rests and transitions?',
    action: 'Keep the pulse through the change',
    drill:
      'Tap through the transition, including the rests. Play it with just the bass, then put back the melody. Check the arrival against the pulse.',
    link: '#/technique',
  },
  tone: {
    title: 'Tone, balance & pedal',
    listen:
      'Could you hear the intended voice, dynamic range and clean changes of resonance in the room?',
    action: 'Bring out the leading voice',
    drill:
      'Play the leading voice alone. Keep its shape as you add the quietest possible accompaniment. Check the pedal changes with someone across the room.',
    link: '#/musicality?expression',
  },
  story: {
    title: 'Phrasing & style',
    listen:
      'Did the phrasing, contrasts and stylistic choices tell a coherent story across the whole performance?',
    action: 'Give the phrase a destination',
    drill:
      'Choose one arrival in the passage. Play two different approaches to it. Ask a listener where the line seemed to lead, without telling them first.',
    link: '#/musicality?artistry',
  },
  presence: {
    title: 'Continuity on stage',
    listen:
      'Did the performance hold together from entrance to final silence, including any recoveries?',
    action: 'Rehearse a secure return',
    drill:
      'Name the next safe entry. Start there from silence, then play the phrase before it and continue across the join without correcting a slip.',
    link: '#/live',
  },
  endurance: {
    title: 'Control to the end',
    listen:
      'Were movement and sound as controlled on the last page as on the first, including transitions between works?',
    action: 'Protect the ending',
    drill:
      'On a fresh day, start with the final page at an easy pace. Connect the previous phrase. Stop if playing feels uncomfortable. Ask your teacher to check movement before another full run.',
    link: '#/technique?movement',
  },
};
export type Area = keyof typeof rubric;
export const areas = Object.keys(rubric) as Area[];
export const marks = {
  clear: 'Secure in performance',
  polish: 'Needs refinement',
  weak: 'Breaks down',
  unsure: 'Couldn’t judge',
};
export type Mark = keyof typeof marks;
export const votes = {
  yes: 'Yes, for this engagement',
  no: 'More preparation needed',
  unsure: 'I can’t say yet',
};
export const roles = {
  teacher: 'Piano teacher',
  pianist: 'Experienced performing pianist',
};
export type Review = {
  key: string;
  run: number;
  ts: number;
  by: string;
  role: keyof typeof roles;
  witnessed: boolean;
  piano: boolean;
  independent: boolean;
  advanced: boolean;
  marks: Record<Area, Mark>;
  vote: keyof typeof votes;
  strength: string;
  place: string;
  advice: string;
};
export type Reading = {
  ts: number;
  by: string;
  title: string;
  fresh: boolean;
  notes: boolean;
  pulse: boolean;
  cue: string;
};
export interface State {
  pinned?: string;
  repairs?: { key: string; review: number; ts: number; note: string }[];
  reviews?: Review[];
  readings?: Reading[];
}
export const normalized = (value: string) =>
  value.trim().toLowerCase().replace(/\s+/g, ' ');
export const complete = (r: Review) =>
  r.witnessed === true &&
  r.independent === true &&
  !!r.by?.trim() &&
  Object.hasOwn(roles, r.role) &&
  Object.hasOwn(votes, r.vote) &&
  typeof r.advanced === 'boolean' &&
  typeof r.piano === 'boolean' &&
  !!r.advice?.trim() &&
  !!r.place?.trim() &&
  !!r.strength?.trim() &&
  areas.every((a) => Object.hasOwn(marks, r.marks?.[a]));
export function weakness(r: Review) {
  return (
    areas.find((a) => r.marks[a] === 'weak') ?? areas.find((a) => r.marks[a] === 'polish')
  );
}
export const endorsed = (r: Review) =>
  complete(r) &&
  r.piano &&
  r.vote === 'yes' &&
  areas.every((a) => r.marks[a] === 'clear');
export const declined = (r: Review) => complete(r) && (r.vote === 'no' || !!weakness(r));
export type Forecast = {
  version: 1;
  key: string;
  at: number;
  verdict: 'supported' | 'hold' | 'open';
  reason: string;
  days: number[];
};
export const linkTo = (key: string) => '#/concert?piece=' + encodeURIComponent(key);
export const date = (ts: number) =>
  new Date(ts).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
