export const rooms = {
  duet: {
    name: 'Piano duets',
    rehearse: [
      [
        'Choose seats and parts',
        'The upper player sits to the right and the lower player to the left. Check elbows and shared keys at the closest passage. Mark who owns the pedal and who turns each page.',
      ],
      [
        'Rehearse the exchange',
        'Play up to the change of leader. The outgoing player looks across early. The incoming player shows the new direction with one small breath. Switch jobs for the repeat.',
      ],
      [
        'Test the landing',
        'Start again from a rehearsal mark near the end. Follow the pianist with the longer line through the last sound and agree how the pedal will clear.',
      ],
    ],
    partner: 'Other pianist',
    cast: 'Two pianists',
    seat: 'At one piano, agree on bench space, the crossing point and one pedal owner. Test the closest reach slowly. Use separate keyboards if your hands collide.',
    final: 'Trade the lead',
    challenge:
      'Play a complete duet. Give an opening cue, agree where the lead changes hands and release together. On the second day, let the other pianist start.',
    ask: 'Could you tell when to take over, even without counting aloud?',
  },
  soloist: {
    name: 'Accompany a soloist',
    rehearse: [
      [
        'Agree on the opening',
        'Ask the soloist for their preferred pace and key. Check the range together. If they need a different key, use matching parts. Rehearse the last bar of the introduction into their first breath.',
      ],
      [
        'Listen from the room',
        'Ask where the soloist needs more space. Play that passage at two accompaniment levels. Have someone listen from a few metres away, or compare two short recordings together.',
      ],
      [
        'Make a rescue plan',
        'Agree on a word, bow change or rehearsal letter after a difficult entrance. Let the soloist skip it once. Keep the accompaniment moving and cue their return at the landmark.',
      ],
    ],
    partner: 'Singer or instrumentalist',
    cast: 'Piano and soloist',
    seat: 'Place the soloist where you can see a breath or bow lift over the score. Agree on the key, the pickup and a comfortable pace. Let them try the highest phrase before deciding.',
    final: 'Support a complete solo',
    challenge:
      'Perform a whole song or movement. Agree on the introduction, a flexible arrival and the final release. Let the soloist change one breath on the second day.',
    ask: 'Could you take the time you needed and still trust the piano underneath you?',
  },
  group: {
    name: 'Play in a group',
    rehearse: [
      [
        'Mark the same map',
        'Check repeats, cuts, pickups and page numbers aloud. Use a shared rehearsal letter where editions differ. Point to the player who gives the first upbeat.',
      ],
      [
        'Listen across the group',
        'Run the busiest passage once without piano. Name the line carrying the pulse and the one carrying the melody. Add your part while keeping both audible.',
      ],
      [
        'Restart from silence',
        'Count the longest rest. Find the sound one bar before your return. Practise starting there on a silent gesture. Agree who releases the final sound.',
      ],
    ],
    partner: 'Fellow player',
    cast: 'Piano and at least two other players',
    seat: 'Make a triangle with clear sightlines. Agree who starts, who keeps the pulse and who signals a cut. Mark the same rehearsal letters in every part.',
    final: 'Hold the group together',
    challenge:
      'Play a complete ensemble work with at least two other musicians. Change leaders, re-enter after a rest and agree on a common ending. Try a different leader on day two.',
    ask: 'Could you hear the other players and find the piano again after the rest?',
  },
};
export type Room = keyof typeof rooms;
export const tracks = Object.keys(rooms) as Room[];
// Existing piano scores serve as short part-reading studies, not new arrangements.
export const pages = {
  'fur-elise': 'Beethoven · Für Elise',
  'mutopia-1612': 'Minuet in A minor · BWV Anh. 120',
  'mutopia-61': 'Bach · Invention No. 8',
  'mutopia-2080': 'Tchaikovsky · Old French Song',
  gymnopedie: 'Satie · Gymnopédie No. 1',
  'prelude-in-e-minor': 'Chopin · Prelude in E minor',
  'mutopia-98': 'Handel · Sonatina in B-flat',
};
export type PageId = keyof typeof pages;
export type Exercise = 'join' | 'exchange' | 'rest' | 'follow' | 'cut' | 'recover';
export type Study = {
  id: string;
  room: Room;
  title: string;
  focus: string;
  drill: Exercise;
  page: PageId;
  from: number;
  to: number;
  lead: 'upper' | 'lower';
  you: string;
  them: string;
  test: string;
  repair: string;
  stretch: string;
};
export const course: Study[] = [
  {
    id: 'entrance',
    room: 'duet',
    title: 'Come in together',
    focus: 'See the breath before you hear the first note.',
    drill: 'join',
    page: 'fur-elise',
    from: 1,
    to: 4,
    lead: 'lower',
    you: 'Count three quiet pulses in bar 1. Watch the upper player’s wrist. Enter on the first pulse of bar 2 and leave space for their reply.',
    them: 'Play the upper line. Show the pace with a small lift before you start. Breathe towards the first note of bar 2.',
    test: 'Did the lower line meet the upper one at the start of bar 2?',
    repair:
      'Play only the end of bar 1 and the first sound of bar 2. Meet the downward motion instead of waiting for the sound.',
    stretch: 'Swap upper and lower parts. Repeat with eye contact and no spoken count.',
  },
  {
    id: 'answer',
    room: 'duet',
    title: 'Pass the phrase',
    focus: 'Make the other pianist sound like the continuation of your line.',
    drill: 'exchange',
    page: 'mutopia-1612',
    from: 1,
    to: 4,
    lead: 'upper',
    you: 'Lead the upper line, then sing the lower answer silently. Keep counting in three while the lower part moves.',
    them: 'Take the lower line. Match the length of the other player’s short notes. Keep the same pace in the gaps.',
    test: 'Did the change of player sound like one continuous thought?',
    repair:
      'Clap the two parts separately. Speak the other player’s first beat while you clap yours.',
    stretch: 'Change seats and repeat with the roles reversed.',
  },
  {
    id: 'space',
    room: 'duet',
    title: 'Share the keyboard',
    focus: 'Leave room for the next hand and the next sound.',
    drill: 'cut',
    page: 'fur-elise',
    from: 5,
    to: 8,
    lead: 'lower',
    you: 'Trace your route without sound. Mark the closest reach. Keep the lower hand clear of the upper player’s thumb. Agree where the sound should clear.',
    them: 'Trace the upper line. Name the shared space and cue the last release with a visible lift. Keep pedal off for the first pass.',
    test: 'Could both hands move freely and leave the last sound together?',
    repair:
      'Move the benches apart or use two keyboards. Rehearse the closest reach and the release on their own.',
    stretch:
      'On a piano with a pedal, let one pianist handle it and compare the clarity.',
  },
  {
    id: 'canon',
    room: 'duet',
    title: 'Follow a moving lead',
    focus: 'Keep your own line while listening one bar ahead.',
    drill: 'rest',
    page: 'mutopia-61',
    from: 1,
    to: 4,
    lead: 'lower',
    you: 'Hear the opening in the other part, count the first bar and bring the same gesture in a bar later. Keep your line independent.',
    them: 'Start the upper part. Keep the opening light enough for the second entrance to register. Listen down when the imitation begins.',
    test: 'Could you identify the second entrance without either player slowing down?',
    repair:
      'Sing the answer over the opening. Play through just the first two bars, then add the third.',
    stretch: 'Try starting from the middle with a silent preparation.',
  },
  {
    id: 'breath',
    room: 'soloist',
    title: 'Catch the breath',
    focus: 'Let the soloist choose the moment to begin.',
    drill: 'follow',
    page: 'mutopia-2080',
    from: 0,
    to: 4,
    lead: 'lower',
    you: 'Hear the short pickup before bar 1. Leave the lift to the soloist. Place your first bass sound under their next step.',
    them: 'Sing or play the upper melody. Show one easy breath before the pickup. Try the same entrance again at a slightly different pace.',
    test: 'Could the soloist begin naturally without waiting for the piano?',
    repair: 'Hear just the breath, pickup and first shared beat. Look up a beat earlier.',
    stretch: 'Try the same cue with a bow, a nod or a visible lift instead of a breath.',
  },
  {
    id: 'balance',
    room: 'soloist',
    title: 'Leave the melody room',
    focus: 'Hear the end of each sung or played note from your seat.',
    drill: 'exchange',
    page: 'gymnopedie',
    from: 5,
    to: 8,
    lead: 'lower',
    you: 'Let the bass place the beat and keep the following chord in the background. On fixed touch, shorten its tail or lower the keyboard volume.',
    them: 'Sing or play the upper line in a comfortable octave. Point to one syllable or attack that disappears behind the piano.',
    test: 'Was the quietest part of the melody easy to follow?',
    repair:
      'Try bass alone, then restore the chord. Check what changes from across the room.',
    stretch:
      'Try two balances and let the soloist choose without being told which is which.',
  },
  {
    id: 'freedom',
    room: 'soloist',
    title: 'Move with the line',
    focus: 'Stretch one arrival without losing the pulse that follows.',
    drill: 'follow',
    page: 'prelude-in-e-minor',
    from: 1,
    to: 4,
    lead: 'lower',
    you: 'Trace the repeated lower chords quietly. Watch for the soloist’s change of direction, allow room, then find the next shared beat.',
    them: 'Take the top line. Choose one arrival to linger on. Signal the way out with a breath or a movement.',
    test: 'Did you regain the pulse together after taking time?',
    repair:
      'Agree on one point of arrival. Speak the subdivisions through the stretch and meet at that point.',
    stretch:
      'Change the length of the hesitation without telling the pianist in advance.',
  },
  {
    id: 'cover',
    room: 'soloist',
    title: 'Rescue a missed entrance',
    focus: 'Give the soloist somewhere safe to come back in.',
    drill: 'recover',
    page: 'mutopia-2080',
    from: 1,
    to: 4,
    lead: 'lower',
    you: 'Agree on bar 3 as a meeting point. If the melody drops out, keep the lower line steady and look up before the return. Keep going.',
    them: 'Leave the melody out for bar 2. Watch the pianist, breathe and join again at bar 3.',
    test: 'Could the soloist rejoin without stopping or rushing?',
    repair:
      'Practise only the final beat before the meeting point and the first beat after it.',
    stretch:
      'Use a different return point in your own song. Agree on the cue before you start.',
  },
  {
    id: 'anchor',
    room: 'group',
    title: 'Find the anchor',
    focus: 'Know which player gives you the pulse and which carries the tune.',
    drill: 'join',
    page: 'mutopia-98',
    from: 1,
    to: 4,
    lead: 'lower',
    you: 'Start the lower line with the leader. Keep your eyes on the cue and your ears on the melody as it enters.',
    them: 'One player takes the upper line. A second shows the pulse with a hand and gives a clear preparation before everyone starts.',
    test: 'Did the group find one pace before the upper part entered?',
    repair:
      'Let the leader show a full silent bar. Everyone points to the same first beat before playing.',
    stretch: 'Rotate the leader. Name the player you listen to if the group drifts.',
  },
  {
    id: 'handover',
    room: 'group',
    title: 'Step into the foreground',
    focus: 'Pass the lead clearly without changing speed.',
    drill: 'exchange',
    page: 'mutopia-1612',
    from: 1,
    to: 4,
    lead: 'upper',
    you: 'Take the upper part for the first two bars. Look towards the next player before they continue your line in bar 3. Keep counting while you listen.',
    them: 'One player takes the lower line throughout. Another takes over the upper line in bar 3. Match its length and character.',
    test: 'Did the handover leave the pulse and character intact?',
    repair:
      'Have both melody players point to the join while the lower player carries the pulse. Repeat with sound.',
    stretch: 'Make the handover with a glance alone. Switch who initiates it.',
  },
  {
    id: 'landmark',
    room: 'group',
    title: 'Find your way back',
    focus: 'Listen for a landmark instead of chasing missed notes.',
    drill: 'recover',
    page: 'mutopia-61',
    from: 1,
    to: 4,
    lead: 'lower',
    you: 'Count the opening rest, play the lower entry, then deliberately leave bar 3 to another player. Rejoin in bar 4 without catching up.',
    them: 'Keep the upper line going. A third player covers bar 3 of the lower line and makes eye contact before returning it.',
    test: 'Did the group keep moving through the silent bar and the return?',
    repair:
      'Name the landmark out loud. Start just before it and practise landing on the other side.',
    stretch:
      'In your own score, agree on a second safe return in case the first one passes.',
  },
  {
    id: 'finish',
    room: 'group',
    title: 'Release as one',
    focus: 'Let the audience hear one ending.',
    drill: 'cut',
    page: 'gymnopedie',
    from: 5,
    to: 8,
    lead: 'lower',
    you: 'Play the lower part. At the end of this excerpt, keep watching the leader until the release. Let the sound settle before you move.',
    them: 'One musician takes the upper part. The other directs a slight broadening and signals a clear lift to end the excerpt.',
    test: 'Could you hear a single end to the sound?',
    repair:
      'Rehearse just the last sound. Agree whether a lift or the end of a circle means release.',
    stretch: 'Try a longer hold. On a piano with pedal, coordinate the pedal lift too.',
  },
];
export const home = '#/ensemble';
export const lessonUrl = (t: Study) => home + '?study=' + t.id;
export const stageUrl = (room: Room) => home + '?perform=' + room;
export const roomOf = (r?: string | null): Room | undefined =>
  r && Object.hasOwn(rooms, r) ? (r as Room) : undefined;
