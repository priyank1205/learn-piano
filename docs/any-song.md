# Any song

Every piece can have a guided lesson like the [set pieces](set-pieces.md), whether or not someone wrote one. The app writes out the music, works out fingers, finds the hard spots and splits the piece into sections. It does this for all 220 library scores without a hand-made lesson, and for song files you add.

## Adding a song

Go to Songs, then **Have a song of your own?**, or open `#/add`.

| File | What the app gets | What it has to guess |
| --- | --- | --- |
| MusicXML, MXL | Every note by name, hands, key, fingers and signs | Almost nothing |
| MIDI | Key presses, speed and time signature | Note names and rhythm, and the hands if there is one track |

PDFs, photos and recordings don’t work. They hold a picture or a sound, not the notes. The app says so when you try one.

Before saving you see the first bars, can choose which part each hand plays, and can listen. The file is read on this device and never uploaded. Adding the same file twice opens the one you have.

- **Repeats** are written out in playing order, with first and second endings, D.C., D.S. and codas.
- **Changes of time signature** are not followed. The app counts on in the main one and says so.
- **Notes beyond your keyboard** move by octaves. [My piano](keyboard-check.md#switching-pianos) lets you compare the changed bars with the full-piano version of your file.
- **Songs** are part of the backup file.

## In your practice

An added song joins longer sessions straight away. A library piece joins when you choose **Add to my practice**. Each longer session gives one turn to a piece of your own. If there is only one turn, your pieces and the set pieces take it day about. **Remove this song** deletes its notes and keeps your practice history.

A lesson is saved the first time you practise it, so its sections never move while you are learning them.

## How good are the lessons

The 23 hand-made lessons are the answer key. A person’s choice is not the only right one, so none of these should reach 100%.

| What | Result |
| --- | --- |
| Notes missing from the written music | None in 237 library scores, and one extra |
| Fingers against numbers printed by publishers | 81% the same, 94% within one finger |
| Common scales with the standard fingering | 36 of 36 |
| Section starts within a bar of a person’s | 57 of 82. Cutting at random gets about one in four |
| Which of two sections is harder | Agrees with a person 71% of the time |
| Hands, from a single line of notes | 92% of notes |
| Notes and rhythm read back from a MIDI file | 99% when it is exact, 98% when played slightly unevenly |

What it is weak at:

- **The hardest bars.** It finds hard bars, but it picks the same ones a person did only a little more often than chance.
- **The music.** It can say what the hands do, not why the piece goes there. It doesn’t mark pedal or touch.
- **Levels.** Its guesses were about a level and a half out, so it doesn’t show one.
- **Free playing.** A MIDI file recorded without a steady beat gives odd rhythms. The app warns you.
- **Songs for a band.** You can choose two parts, but it doesn’t arrange them for piano.

No teacher has checked these lessons, and each one says the app made it.

## In the code

- `src/lesson/add/` reads files. `file.ts` looks inside to see what it was given. `musicxml.ts` and `midi.ts` turn it into notes, and `hands.ts` decides who plays what. There are no added dependencies.
- `src/lesson/auto/` makes the lesson. `raw.ts` is the common form for notes, `library.ts` reads library scores into it, `notate.ts` writes it as sheet music, `fingering.ts` and `scales.ts` choose fingers, `measure.ts` and `sections.ts` find where to cut, `spots.ts` finds what is hard, and `teach.ts` puts the lesson together.
- `src/lesson/open.ts` finds the lesson for any piece: hand-made first, then saved, then made now.
- Exercises use the same recipes as the set pieces, so the engine and the grader are unchanged.
