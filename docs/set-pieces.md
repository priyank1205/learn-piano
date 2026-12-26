# Set pieces

Stages 6 to 9 are built on 23 pieces, taught section by section at `#/piece`. They climb from Level 4 to Level 10 of the Royal Conservatory (RCM) Piano Syllabus, 2022 edition, without skipping a level. Every level has an older piece, a later one and a study. Any other piece can have a lesson the app makes itself. See [any song](any-song.md).

| Stage | Level | Older | Later | Study |
| --- | --- | --- | --- | --- |
| 6 · Early intermediate | 4 | Minuet in A minor, BWV Anh. 120 | Tchaikovsky, Old French Song | Burgmüller, Ballade |
| 6 | 5 | Handel, Sonatina in B-flat | Satie, Gymnopédie No. 1 * | Burgmüller, Inquiétude * |
| 7 · Intermediate | 6 | Kuhlau, Sonatina Op. 20 No. 1, Allegro | Schumann, Of Foreign Lands and People | Czerny, Op. 821 No. 7 * |
| 7 | 7 | Bach, Invention 8 | Beethoven, Für Elise and Chopin, Prelude in E minor | Czerny, Op. 821 No. 15 * |
| 8 · Advanced | 8 | Beethoven, Sonata Op. 49 No. 2, first movement | Chopin, Waltz in B minor | Czerny, Op. 821 No. 18 * |
| 8 | 9 | Beethoven, Sonata Op. 79, finale | Schubert, Moment musical No. 3 | Czerny, Op. 821 No. 19 * |
| 9 · Advanced | 10 | Bach, Prelude and Fugue in C, BWV 846 | Debussy, Clair de lune | Scriabin, Étude Op. 2 No. 1 * |

\* The syllabus doesn’t list this one at that level. The app placed it, and its page says so.

## How a piece is taught

Practise starts new pieces at the lowest unfinished level in your stage. You can still choose a harder piece and continue it once you’ve started.

1. **The map** shows every section, how hard it is and which bars come back. Für Elise has 125 bars and 47 different ones.
2. **Hard spots** come first. Each says why people get stuck and has one to three short exercises cut from those bars.
3. **Right hand, left hand, together.** The music waits. A step is done at 85% right first time.
4. **With the beat** starts from your recent playing. Take the suggested small tempo step or choose a preset at 50%, 70% or 90% of full speed.

A section passes with two clean takes: 97% of the notes, 85% on the beat, at 90% of full speed. The piece passes with two clean takes of all of it. These numbers come from the repertoire thresholds in [the skill tree](skill-tree.json). A slip points to the exercise written for that bar.

A passed piece comes back after 3, 10, 30 and 60 days.

Full speeds are set for a learner at that level, not for a concert. RCM asks for scales at about 5 notes a second in Level 7 and 7 in Level 9, so no piece asks for much more than that. A test holds every piece to it.

Seven pieces say **Needs a pedal**. You can learn the notes on the Casio, but finish them on a real piano. Bars are counted as you play them, so where repeats are written out the numbers run ahead of a printed copy.

## Fingering

Every note has a finger number. Where the edition prints one, the app uses it. The rest come from a small program that looks for the least awkward hand movement, with corrections by hand. Tested against 1,297 numbers printed by publishers in 21 editions, it matched about 60% exactly and 88% within one finger. It is a sensible start, and no teacher has checked it.

## In the daily session

- In stages 6 to 9 a piece leads two sessions in three, or three in four once the lessons are done. Up to two pieces are open at a time.
- **30, 45 and 60 minutes** are ten minutes of the usual session, then two to four blocks on pieces. Home suggests 30. Your plan can change that.
- Written reviews with a teacher or a friend are optional. They never hold up the path.

## How long it takes

Stages 6 to 9 usually take around 1,210 hours. That is about four years at an hour a day, six days a week, or about eight at half an hour. UK exam boards publish a study time for each grade: 60 hours for Grade 1 up to 320 for Grade 8 ([University of West London, Music Grades specification](https://lcme.uwl.ac.uk/media/jeelt5f4/music-grades-specification.pdf)). The app treats Grade 8 as RCM Level 10, which is a rough match and not an official one.

[Diploma studio](diploma.md) follows Level 10. Its concert work and live assessments are separate from the time estimates above.

## Next to tonebase

Both teach Für Elise. This compares the app with what tonebase says about [its course](https://www.tonebase.co/piano/courses/seymour-bernstein-teaches-fur-elise-composed-by-beethoven). Nobody here has taken it.

| | tonebase | This app |
| --- | --- | --- |
| Teacher | An hour of video with Seymour Bernstein | Written notes and short exercises |
| Sound | Dynamics, pedalling and touch, shown at a concert grand | Can’t be heard on the Casio, so it is only described |
| Interpretation | Form and musical reasons, with a full performance | A line or two for each section |
| The bars you get wrong | You notice them yourself | Named after every take, with an exercise for that bar |
| Fingering | Not stated | On every note, worked out by the app |
| Whether you can play it | Your own judgement, or a teacher’s | A measured pass: notes, beat and speed |
| When to come back | Up to you | Scheduled |
| Range | More than 1,000 lessons | 23 pieces taught by hand, and any other with a lesson the app makes |

tonebase is clearly better at sound and interpretation, and those matter more at every level up. The app is better at showing what went wrong and what to do today. They work well together.

## In the code

- `src/lesson/pieces/*.ts` holds the teaching as data. Another piece needs an entry there and a score.
- `src/lesson/scores/*.txt` holds the engraved scores, built by `scripts/lessons/build.py` from the public domain sources.
- `src/lesson/drills.ts` turns a line such as `bursts right 5-8` into an exercise.
- `src/lesson/progress.ts` works out what has been passed. `src/lesson/today.ts` picks the next section.
- `src/daily/learner.ts` plays four simulated learners through the whole path.
