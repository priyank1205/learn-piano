# Tune book

Open **Tune book** from Tonight or Path, or go to `#/tunes`. It holds 38 short tunes for stages 1 to 5. Each one uses something a lesson has just taught, so there is real music to play from the first day.

| Stage | Tunes | What they build |
| --- | --- | --- |
| 1 | 6 | Three to five notes in the right hand, long and short notes |
| 2 | 8 | A full five-finger position, bass clef, first tunes with both hands |
| 3 | 8 | Chords under a melody, waltz time, reading two staves |
| 4 | 9 | Inverted chords, sharp keys, offbeats, a walking left hand |
| 5 | 7 | Independent hands, flats and sharps, rolling and jumping basses |

## Learning a tune

1. **Right hand**, **Left hand** and **Together** wait for you. The sheet shows the next note, and finger numbers appear where the hand moves. Reaching 85% of the notes ticks off the step.
2. **With the beat** gives a count-in. Use the suggested tempo after a take, or choose Slow (65%), Steady (85%) or Full speed. For a one-hand tune, **Piano plays along** adds an accompaniment.
3. After a miss, practise the bar it happened in, then go back to the whole tune.

A right note that comes late is reported as late, up to halfway to the next note. It counts against the beat, not the notes. If every note is late by the same amount, the page suggests the [keyboard check](keyboard-check.md).

A tune passes with 90% of the notes right and 85% on time, at 85% of full speed or faster. Bar practice, slow takes and one hand of a two-hand tune are saved as practice. On-screen playing is an unsaved preview. **Guide me** demonstrates the tune first.

Passed tunes come back after 3, 10, 30 and then every 60 days. Passes on the same day count once. An overdue tune is offered, never shown as owed.

## On the path and in daily practice

A lesson leads into its tunes, then into the next lesson. A stage includes its tunes. Earlier completed stages keep their place on upgrade. Exploring a harder lesson leaves the tune list intact. Once the lessons and tunes are done, Practise brings in the [stage piece](curriculum.md#stage-pieces-in-practise).

In stages 1 to 3, up to two sessions in a row lead with a tune, then another skill has a turn. When recent playing shows something to repair, the two alternate. Stages 4 and 5 alternate while lessons remain. A missed check gets another turn before a review. A clean slow take prepares the next tempo. At most one tune session in three is a review while there are new tunes to learn. After a break, the coach picks a tune you already know.

## Adding a tune

[Tunes](../src/book/tunes.ts) are data: a title, key, metre, tempo, lesson and a line of notes. The [parser](../src/book/notation.ts) builds the score, left-hand patterns and finger numbers. Keep ids stable, because progress is stored against them. [Tests](../src/book/book.test.ts) check bar lengths and the keyboard range.

The arrangements are simplified versions of traditional and out-of-copyright melodies, plus a few written for this book. Every traditional tune was compared bar by bar with at least one published score. Joy to the World, Scarborough Fair and Mary, With Both Hands were corrected as a result. A few rhythms are evened out on purpose, and Morning Mood leaves out its small ornament. Swan Lake, In the Hall of the Mountain King, the Canon, This Old Man, Eine kleine Nachtmusik and Morning Mood were checked against one full score each, so look there first if something sounds off.
