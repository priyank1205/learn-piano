// The pianist can use any step, even on the day of a first performance.
// The order here only chooses what to suggest next.
export const rooms = {
  opening: {
    title: 'Own the first phrase',
    label: 'Private · 1 min',
    group: 'Getting comfortable',
    setup:
      'Start away from the keys. Walk up, sit down and hear the first phrase in your head. Play just the opening four bars, then let the sound settle.',
    listen: 'Could you start at your chosen pace and let the phrase finish?',
    goal: 'One calm entrance. Four bars are enough.',
    retry:
      'Sit away from the piano again. Hear the pace of the second bar before playing the first.',
  },
  slip: {
    title: 'Leave one note behind',
    label: 'Recovery · 1 min',
    group: 'Recovery practice',
    setup:
      'Take a familiar phrase. Pick one melody note to leave out on purpose. Feel the pulse through the gap and play on for two bars. Leave that note behind.',
    listen: 'Did the pulse survive the missing note?',
    goal: 'Leave one note out. Land on the next beat.',
    retry:
      'Tap the pulse with one hand. Play the tune with the other and leave out one sound. Bring both hands back next time.',
  },
  blank: {
    title: 'Find a way back in',
    label: 'Recovery · 2 min',
    group: 'Recovery practice',
    setup:
      'Choose a landmark you already know in the middle of the piece. Look away from the score and take your hands off the keys. Picture that place, then enter there from memory and play two bars.',
    listen: 'Could you begin at the landmark without going back to the opening?',
    goal: 'Hear the landmark. Start there without a run-up.',
    retry:
      'Look at the score and name the first shape in each hand. Play two bars, look away, then try that entry once more.',
  },
  noise: {
    title: 'Return after a distraction',
    label: 'Recovery · 1 min',
    group: 'Recovery practice',
    setup:
      'Play a familiar passage and watch for a silent cue. When it appears, lift your hands for a moment. Hear the next phrase, then continue from your chosen landmark. This planned pause belongs only in practice.',
    listen: 'Could you settle and resume at the landmark after the interruption?',
    goal: 'Watch for the cue. Pause, then rejoin.',
    retry:
      'Practise the landing by itself. Next time, leave only a small gap before you rejoin.',
  },
  dress: {
    title: 'Rehearse the whole occasion',
    label: 'Private · Whole work',
    group: 'From room to stage',
    setup:
      'Set out your score, check the bench and practise a page turn. Walk in, acknowledge an imagined audience and play the entire work in one go. Wait through the last silence before standing.',
    listen: 'Did you carry the piece from the first sound to the final silence?',
    goal: 'Give the whole performance, including the ending.',
    retry:
      'Practise the transition that stopped you. Join the bar before it to the bar after it, then leave the next full run for later.',
  },
  friend: {
    title: 'Play for one person',
    label: 'Trusted listener · Whole work',
    group: 'From room to stage',
    setup:
      'Choose someone you feel comfortable with. Ask them to listen quietly to the end. Say the title, take your seat and play the whole piece. Thank them before asking for one observation.',
    listen: 'Could you bring the music back to the listener after a slip?',
    goal: 'Let one person hear the story all the way through.',
    retry:
      'Play the opening for the same listener with permission to stop there. Try the whole piece when you feel ready.',
  },
  group: {
    title: 'Hold a small room',
    label: 'Two or more listeners · Whole work',
    group: 'From room to stage',
    setup:
      'Invite a few people to a run-through. Choose one person to give feedback. Introduce the piece in a sentence. Let the room become quiet before you begin. Keep going through ordinary movement in the room.',
    listen: 'Could the listeners follow the piece from beginning to end?',
    goal: 'Include the room. Leave space after the final note.',
    retry:
      'Try the entrance and ending for one person first. Then bring the group back together.',
  },
  stage: {
    title: 'Perform for an audience',
    label: 'Live event · Whole work',
    group: 'From room to stage',
    setup:
      'Choose a real occasion with at least two listeners, even a small home concert. Agree on your introduction and exit. Check the piano and score in advance. Play through, acknowledge the room and ask one listener what stayed with them.',
    listen: 'Did the performance hold together for the audience?',
    goal: 'One intention, from the first breath to the last silence.',
    retry:
      'Give the tricky link one quiet rehearsal in private before arranging another audience run.',
  },
};
export type Step = keyof typeof rooms;
export const steps = Object.keys(rooms) as Step[];
export const recovery = (s: Step) => s === 'slip' || s === 'blank' || s === 'noise';
export const audience = (s: Step) => s === 'friend' || s === 'group' || s === 'stage';
export const needsMark = (s: Step) => s === 'blank' || s === 'noise';
export const wholeRun = (s: Step) => s === 'dress' || audience(s);
export const stepOf = (raw: string | null) =>
  raw && Object.hasOwn(rooms, raw) ? (raw as Step) : undefined;
export const feelings = {
  steady: 'Settled',
  awake: 'Butterflies',
  rush: 'Rushing',
  tight: 'Tense hands',
  blank: 'Worried I’ll forget',
};
export type Feeling = keyof typeof feelings;
export function settle(f: Feeling, mark: string) {
  switch (f) {
    case 'steady':
      return 'Hear the first sound you want to share. Give it room to arrive.';
    case 'awake':
      return 'Let the butterflies be there. Pick one person to play for and imagine sending the first phrase to them.';
    case 'rush':
      return 'Hear the busiest part of the phrase at a comfortable speed. Keep that pulse as you start.';
    case 'tight':
      return 'Rest your hands in your lap. Let the bench carry your weight. Return to the keys only when it feels easy.';
    case 'blank':
      return (
        'You have a way back in. Picture ' + mark + ' and silently hear what comes next.'
      );
  }
}
export const outcomes = {
  steady: 'Kept the flow',
  recovered: 'Slipped and carried on',
  rejoined: 'Paused and rejoined',
  restart: 'Went back to the start',
  stopped: 'Stopped early',
};
export const heard = {
  continuous: 'I could follow it throughout',
  returned: 'A pause, then the music returned',
  lost: 'I lost the thread',
};
export const home = '#/live';
export const projectUrl = (key: string) => home + '?piece=' + encodeURIComponent(key);
export const sessionUrl = (key: string, s: Step) => projectUrl(key) + '&step=' + s;
