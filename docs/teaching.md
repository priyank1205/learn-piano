# Guide me

Open a lesson and choose **Guide me**. In a guided passage, **Help me here** picks up at the current difficulty. For one example, open [Find middle C](#/path?study=middle-c). For a longer example, open [Für Elise](#/songs?piece=fur-elise), start the first right-hand lesson and choose **Guide me**.

## How a walkthrough works

1. **Watch.** Start with a musical idea and up to five changes. **Hear it slowly** plays the example at 70%. Choose 50% or 100% or pick one note to inspect it. **Show me how** adds a physical or listening cue. When available, unpack a chord or listen to the rhythm on one key.
2. **Play.** Choose **My turn** and follow the lights at your own pace. On screen, tap the keys of a chord in any order. With MIDI, play the notes together. A slip gets a correction from the key you played to a missing key. Repeated slips offer a slower pair to practise. **Rejoin phrase** puts the pair back into context.
3. **Apply.** Listen to your take and try the same group from memory. **Still tricky?** offers help with the notes, rhythm or sound. Groups overlap by one change so you can practise the join. **Back to lesson** or Escape leaves the walkthrough at any time.

**Start here next time** remembers a spot in this browser for the same lesson, pitches and relative rhythm. A current slip takes priority over a saved spot. **Guide me automatically in lessons** is optional. Daily practice keeps guides on demand and pauses the practice clock during the walkthrough.

## What counts

The teacher uses authored lesson cues, the actual score and the notes you play. Its take stays in memory and is discarded on exit or restart. Walkthroughs never grant a pass. A bar opened with hints is assisted. First reads, independent listening prompts, memory tests and timed performances keep their own checks. Ear training uses a separate worked example before listening.

Pauses are described relative to your own pace on clean, single-note groups. A connected-touch exercise can point out silence between MIDI key releases and attacks. These observations are for practice. Fingering is suggested. The guide cannot see your posture, identify which finger you used or judge acoustic tone from fixed-velocity MIDI. Use the contrasting examples, listen to your instrument and seek a teacher’s feedback on movement and interpretation.

## Implementation

- `src/teaching/Classroom.tsx` switches the active input and audio listeners while preserving the lesson in React Activity. Daily practice keeps the scheduled session alive outside that boundary.
- Course adapters provide note events in seconds, teaching text, optional notation, contrast clips and per-note details. The helper in `lesson.ts` groups simultaneous attacks, preserves spacing and maps a saved position to the matching music.
- `Walkthrough.tsx` uses the existing audio clock, piano and Rehearsal input handling. Settings store only preferences and lesson positions. No new audio service, model or user account is required.
- Run `npm test -- src/teaching` to check the catalog, independent examples, timing observations, assisted input, and Für Elise transitions.
