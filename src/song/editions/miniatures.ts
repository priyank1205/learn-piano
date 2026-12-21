import type { Piece } from '../catalog.ts';
import type { Focus } from '../../daily/music.ts';

// One character per beat. Dots hold the preceding key. A complete
// eight-bar miniature fits on five white keys above middle C.
function sketch(
  title: string,
  stage: 1 | 2,
  skill: string,
  focus: Focus,
  tip: string,
  melody: string,
  bass: string,
  tempo: number
): Piece {
  const notes: Record<string, number> = { C: 60, D: 62, E: 64, F: 65, G: 67 };
  const low: Record<string, number> = { C: 48, D: 50, E: 52, F: 53, G: 55 };
  const bars = melody.split(' ').map((bar, i) => {
    const right: Piece['bars'][number]['right'] = [];
    for (const key of bar)
      if (key === '.') right.at(-1)![1]++;
      else right.push([notes[key]!, 1]);
    return { right, left: low[bass[i]!]! };
  });
  return {
    title,
    stage,
    genre: 'Miniature',
    composer: 'Learn Piano',
    edition: 'Original miniature',
    mood: tempo > 74 ? 'Bright' : 'Calm',
    level: stage === 1 ? 'Starter' : 'Beginner',
    meter: melody.indexOf(' ') as 3 | 4,
    tempo,
    bars,
    tip,
    skill,
    skills: focus === 'keys' ? ['keys'] : ['keys', focus],
    focus,
    titles: ['First thought', 'Answer', 'A small change', 'Home'],
  };
}
export const miniatures = {
  'two-lights': sketch(
    'Two Lights',
    1,
    'Middle C and D',
    'keys',
    'Rest your thumb on C and your index on D. Let each key come up before repeating it.',
    'C.D. C... D.C. D... C.CD D.C. D.D. C...',
    'CCGGCCGC',
    60
  ),
  'window-rain': sketch(
    'Window Rain',
    1,
    'Three-note echoes',
    'ear',
    'Listen to the opening three notes. Hum the answer before you play it.',
    'EDC. EDC. D.E. C... CDE. EDC. DCD. C...',
    'CCGCCCGC',
    62
  ),
  'kite-tail': sketch(
    'Kite Tail',
    1,
    'Connected steps',
    'touch',
    'Walk up three keys. Release the old note as the next one sounds.',
    'CDE. FED. EDC. D... CDEF E.D. D.E. C...',
    'CFCDCFGC',
    64
  ),
  'night-ferry': sketch(
    'Night Ferry',
    1,
    'First waltz',
    'rhythm',
    'Count one, two, three. Hold each low note until the boat rocks back to one.',
    'C.E D.. E.G E.. C.E F.D D.E C..',
    'CGCCCFGC',
    66
  ),
  'little-bells': sketch(
    'Little Bells',
    2,
    'Fifths',
    'keys',
    'Find C and G before you begin. Let the small steps fill the gap.',
    'C.G. EDC. G.E. D... C.G. FED. EGDC C...',
    'CCCGCFGC',
    72
  ),
  'copper-clock': sketch(
    'Copper Clock',
    2,
    'Repeated notes',
    'rhythm',
    'Let each repeated key rise. Give the two short notes equal space.',
    'GGD. GGD. EFED C... CCE. FFE. DED. C...',
    'GGCCCFGC',
    82
  ),
  'morning-glass': sketch(
    'Morning Glass',
    2,
    'Broken triad',
    'chords',
    'Find C, E and G as a shape. Play one key at a time.',
    'CEG GE. DFD FD. EGC E.D DGD C..',
    'CCDFCCGC',
    76
  ),
  'answering-hills': sketch(
    'Answering Hills',
    2,
    'Question and answer',
    'ear',
    'Hum the first two bars. Listen for the ending that sounds like an answer.',
    'C.DE G... E.DC D... E.FG FED. EDC. C...',
    'CCCGCFGC',
    70
  ),
};
