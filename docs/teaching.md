# Guide me

Open a lesson and choose **Guide me**. In a guided passage, **Help me here** picks up at the current difficulty. For one example, open [Find middle C](#/path?study=middle-c). For a longer example, open [Für Elise](#/songs?piece=fur-elise), start the first right-hand lesson and choose **Guide me**.

## Your first move

Path and Practise introduce a new movement with one short, optional exercise. For middle C, settle at the keyboard, put your right thumb just left of the pair of black keys and let the key rise. Later you might try only a crossing, the bass line or the inside voice. Use **Hear it** for a model. **Skip to study** goes straight to the full phrase.

Release the keys to finish. Add the missing notes of a chord before moving on, or join a short group to more of the score. For example, a long scale can grow from five changes to ten. Choose **Full study** whenever you feel ready. A slip offers **Work through it** for just those notes.

MIDI saves the group as practice. Come back to the same group after a correction or continue with the next one after a clean attempt. Only the complete study can earn a pass. The screen piano is a temporary preview.

## How a walkthrough works

1. **Watch.** Start with a musical idea and up to five changes. **Hear it slowly** plays the example at 70%. Choose 50% or 100% or pick one note to inspect it. **Show me how** adds a physical or listening cue. When available, unpack a chord or listen to the rhythm on one key.
2. **Play.** Choose **My turn** and follow the lights at your own pace. On screen, tap the keys of a chord in any order. With MIDI, play the notes together. A slip gets a correction from the key you played to a missing key. Repeated slips offer a slower pair to practise. **Rejoin phrase** puts the pair back into context.
3. **Apply.** Listen to your take and try the same group from memory. **Still tricky?** offers help with the notes, rhythm or sound. After a clean group, **Join the next group** carries the last change into the next group so you can practise the join. **Back to lesson** or Escape leaves the walkthrough at any time.

**Start here next time** remembers a spot in this browser for the same lesson, pitches and relative rhythm. A current slip takes priority over a saved spot. **Guide me automatically in lessons** is optional. Daily practice keeps guides on demand and pauses the practice clock during the walkthrough.

## Work through it

Choose **Work through it** after a slip, or open **Guide me** and choose **I’m stuck here**.

1. **Find the snag.** The teacher shows which key, chord, beat or release needs attention. The explanation is a possibility to test. Choose **Something else feels hard?** if a different issue fits better.
2. **Isolate it.** Try one short change. For example, tap the written rhythm on one key to find out whether changing pitches is slowing you down. Listen slowly or use the key diagram. A ring marks where you start and a dot shows where to land.
3. **Reconnect.** Play up to five changes without lights. A new miss can move the focus to a different change. Compare your first and latest phrase by ear, try a different exercise or continue the lesson. If your hands feel tense, pause.

On MIDI, open **Journey → Practice notes** to revisit or forget a saved check. Practise can bring one back from the next day, subject to your schedule, rest and keyboard range. A successful repeat after a reminder is practice. Only a fresh, unassisted return on a later day counts as recall. Screen runs stay unsaved. These short checks leave your lesson grades and placement alone.

**What MIDI picked up** shows available measurements for comparable phrases. A consistent early or late offset prompts a setup check. Spacing uses the written proportions at your own pace. Chord spread measures time between attacks. Key release and sustain messages describe different things. Fixed velocity cannot show a voicing contrast. Listen on your own instrument for balance and pedal clarity. Replay uses the pitches, timing and lengths of your notes.

## What counts

The teacher uses authored lesson cues, the actual score and the notes you play. Its take stays in memory and is discarded on exit or restart. Walkthroughs never grant a pass. A bar opened with hints is assisted. First reads, independent listening prompts, memory tests and timed performances keep their own checks. Ear training uses a separate worked example before listening.

Pauses are described relative to your own pace on clean, single-note groups. A connected-touch exercise can point out silence between MIDI key releases and attacks. These observations are for practice. Fingering is suggested. The guide cannot see your posture, identify which finger you used or judge acoustic tone from fixed-velocity MIDI. Use the contrasting examples, listen to your instrument and seek a teacher’s feedback on movement and interpretation.

## Implementation

- `src/teaching/Classroom.tsx` switches the active input and audio listeners while preserving the lesson in React Activity. Daily practice keeps the scheduled session alive outside that boundary.
- Course adapters provide note events in seconds, teaching text, optional notation, contrast clips and per-note details. The helper in `lesson.ts` groups simultaneous attacks, preserves spacing and maps a saved position to the matching music.
- `Walkthrough.tsx` uses the existing audio clock, piano and Rehearsal input handling. Alongside preferences and lesson positions, settings keep up to 24 recent MIDI coaching checks. Each contains a short score example, a teaching cue, a strategy, dates, the outcome and available summary measurements. Raw key events and replay clips from the check stay in memory. No new audio service, model or user account is required.
- `diagnosis.ts` chooses an exercise from the lesson and observed slips. `turn.ts` handles one input and one attempt. `returns.ts` matches the example and schedules a later check.
- Run `npm test -- src/teaching src/daily/schedule.test.ts` to check the catalog, independent examples, timing observations, assisted input, and Für Elise transitions.
