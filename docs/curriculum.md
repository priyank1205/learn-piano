# Learning path

Open **Path** from the main menu. The gold action opens the first unfinished study in the current stage. Use the arrows beside a lesson to choose a variation or revisit a previous one. All stages are available to explore. **Make this my start** changes the suggested starting point without granting any passes. **How it works** lets you restore your assessment suggestion.

Choose [Technique](technique.md) alongside the path for 60 guided movement lessons, scales and arpeggios in all keys, tempo checks and real-score applications. You can bring one exercise into a daily warm-up.

Open [Musicality](musicality.md) for 32 studies in dynamics, phrasing, voicing and pedalling. Compare two readings, shape one yourself and try it in a score. You can also choose it as your 10-minute warm-up.

Stages 1 to 5 include short tunes from the [Tune book](tunes.md). Each lesson leads into the tunes that use it.

| Stage | Focus | Pieces |
| --- | --- | --- |
| 1 · Beginner | Middle C, pulse, treble clef, short echoes | First Snow, opening right hand |
| 2 · Late beginner | Five fingers, bass clef, releases, coordination | Ode to Joy, eight bars |
| 3 · Early elementary | Triads, thumb turns, waltz rhythm, two staves | Minuet in G, eight bars |
| 4 · Elementary | Inversions, arpeggios, subdivisions | Minuet in G minor |
| 5 · Late elementary | Scales together, accompaniment, accidentals | Burgmüller, Arabesque |
| 6 · Early intermediate, Levels 4 and 5 | Minor scales, voice leading, counterpoint | Six [set pieces](set-pieces.md) |
| 7 · Intermediate, Levels 6 and 7 | Leaps, two octaves, three against two | Seven set pieces |
| 8 · Advanced, Levels 8 and 9 | Four against three, memory starts, voicing | Six set pieces |
| 9 · Advanced, Level 10 | Double notes, all major keys, four voices | Four set pieces |

Levels are those of the Royal Conservatory. The path ends at Level 10, ready to start diploma study with a teacher on a real piano.

From stage 6 every piece is [taught section by section](set-pieces.md), with fingering, its hard spots and short exercises. **With a listener** holds the written reviews. They are optional, because the daily session can't ask for them.

## Starting further along

**Where are you now?** (`#/path?choose`) lists the nine stages by what you can already play. Reach it from the first screen of setup, from the first plan or from Home. Sight-reading, ear training, theory, improvisation, musicality and technique then start at a matching lesson, and everything earlier stays open. `src/curriculum/entry.ts` holds the matches.

## Practice

- **Hear it** plays a demonstration. Play one change at a time with lights or work from the staff. Ear studies start with the answer hidden.
- **Hide lights** starts an independent attempt. Untimed checks require the entire phrase in order without corrections. Timed checks use the count-in, correct pitches and on-time changes at the target tempo. Studies of five or more changes allow a slip or two: up to 15% of changes can slip, and from ten changes up to 10% can be wrong notes. The message still names the one to watch. Shorter studies have to be exact. Legato also asks for at least half the transitions in the calibrated overlap band.
- After a slip, loop three nearby changes. Return to the study for a complete attempt. Slow attempts and guided repetitions count as practice. After a take you can compare your performance to the example.
- Connect MIDI to save. On-screen playing is a temporary preview. Saved passes stay earned if a later review needs work. The path recognises plays recorded in Songs, including earlier performances. Reflections are your own notes and include the source of feedback.
- The ten-minute practice can start with a study or a review. When you pass a short one, the next study in that lesson can follow while the warm-up has room. Song assignments have priority. The three-minute practice keeps the short routine. Reviews return after 1, 3, 7, 14 and 30 days of increasing separation, with at most one offered at a time.

## Daily coach

**Practise** starts your session with a connected keyboard. The [adaptive coach](mastery.md) chooses a starting tempo, one skill to focus on and a passage to try. A successful lesson can lead straight into the same skill in a piece next time. **Why this plan?** is available from **Adjust today’s plan** and **My roadmap**.

Inside the two-minute focus, **Try in [piece]** opens the same skill on a bar from your goal piece or recent work. The coach can use a tricky change, a recent lesson or a saved bar. Choose **Continue daily** to rejoin the session. Your recap links back to the bar, hand and edition. [Bar practice](classical.md#explore-a-bar) is recorded separately from independent course checks.

Use **Adjust today’s plan** on the home screen to see the suggestion or change the focus for one session. The coach uses the assessment, goals, song queue, graded practice, recent takes and the review schedules of the four courses. A recent miss or unfinished lesson can bring a skill forward. If a skill has missed five completed course turns, the longest-waiting skill takes priority. Skips leave the rotation alone.

| Time | What you do |
| --- | --- |
| 1 min | Warm up with Path, Technique, Musicality, a song assignment or a familiar phrase. |
| 1 min | Review a scheduled drill or echo a short pattern. |
| 2 min | Work on one lesson in sight-reading, ear training, theory or improvisation. **Continue daily** takes you back to the piano. |
| 2 min | Hear and play a phrase. After a good pass, listen for a pattern, answer one question and try it on the staff. |
| 2 min | Play along. Each alternate round is yours to change. |
| 90 sec | Return to the original. A clean first take lets you try it from memory with help available. |
| 30 sec | Compare your takes, replay your variation and read one next step. |

On a tune day, the tune takes the place of the course lesson and gets 4 minutes. Hear and play and Play along take 75 seconds each, and the return takes 1 minute. In stages 6 to 9 a set piece can lead instead, for 5½ minutes. **30, 45 and 60 minutes** add [longer blocks on your pieces](set-pieces.md#in-the-daily-session) after the recap.

These times are guides. Finish your turn without a cutoff. The coach adjusts the remaining time and leaves room for a last take. The 3-minute session keeps the phrase activities and omits the separate course lesson. Both versions allow skips, pauses and an early finish.

A connected session keeps its course evidence, drills and daily takes in one visit. Each course applies its usual rules for progress. The short pattern question and free variations inform practice without awarding course passes. Daily on-screen previews leave both session history and course progress untouched.

## Progress and limits

The initial assessment can suggest stages 1–3. It has no evidence about advanced technique, so choose a later stage yourself. A stage completes when all its studies, tunes and pieces are passed. Reaching the end means you have completed the selected programme. It does not establish a professional qualification. MIDI cannot assess posture, musical intention or fingering. The Casio's fixed velocity and lack of pedal messages also prevent judging tone balance or pedalling.

[Lesson definitions](../src/curriculum/syllabus.ts) use stable lesson IDs and zero-based study positions. Append variations without reordering existing ones. Studies use the shared rehearsal engine and sequence and legato graders. A lesson can reference a skill in [the tree](skill-tree.json) and offer extra drills. Study passes are independent of item mastery, so they never unlock drills or modify spaced-repetition accuracy.

[Progress](../src/curriculum/progress.ts) is derived from session history and optional settings. A visit keeps its attempts together. A daily warm-up contributes to the existing session. Settings, sessions and recent raw MIDI are included in the usual local backup. Older backups without curriculum fields begin with assessment-based placement and any existing song history.

## Sight-reading

Open **Sight-reading** from Tonight, Path, Practise or Journey. At `#/reading`, Learn waits for each new attack. The first three moves light up, then the lights fade. Listen plays the written rhythm. Practice tools include tempo, playing to a click and individual hands where both parts move together.

**First read** generates a different score. Levels 1–6 require a clean, self-paced read. From level 7, scan the music before starting the count-in and keep playing through mistakes. At the target tempo or faster, aim for 90% correct attacks and 85% on time, with long notes held and releases close to the written ends. A chord counts as one attack. Timed interruptions require a fresh score for credit. Screen play is an unsaved preview.

Clear each of the [24 levels](../src/reading/levels.ts) with three distinct MIDI passes. After a slip, isolate one bar, play it slowly and check the skill again in new music. On returning after an unsuccessful first read, the app can rebuild the missed bar from its seed. Reviews of completed levels return after 1, 3, 7, 14 and 30 days. The final first read removes the note marker by default. Supplement the generated pieces with unfamiliar printed music of varied styles and feedback from another musician.

[Score generation](../src/reading/music.ts) uses a shared timeline for the notation, demonstrations, key targets and timed checks. Tied notes have one attack. The metronome clicks dotted quarters in 6/8 and quarters elsewhere. First-read evidence and recent MIDI use the existing session backup. Reading attempts are independent of Path study passes and skill-tree mastery.

## Ear training

Open **Ear training** from Tonight, Path, Practise or Journey. At `#/ear`, listen, hum what you heard and find it on the piano. Start by finding the note next to middle C. The purple key marks the starting note. Gold shows a requested hint. **Compare** plays your missed note first, then the target. The recap lets you listen to the entire take and the target.

The [30 levels](../src/ear/lessons.ts) cover relative pitch, melodic and rhythmic memory, chords, picking out parts in a mix, playing with both hands and transposing. The last chapter brings these skills to unfamiliar excerpts across all twelve tonal centres, including harmonic minor, inner voices, seventh chords and syncopation. Use **Practise in parts** to hear a voice alone, isolate a hand or work through a long song two bars at a time. All levels are available immediately.

- For an independent pass, stay inside the listening allowance and play the entire answer without help. Slow playback, hints, isolated parts and additional listens are for practice.
- Self-paced levels require the correct pitches on each first try. Five levels use a four-beat count-in and the shared sequence grader. Aim for 90% correct attacks and 85% on time at the target tempo. Screen taps can preview timing feedback. Only MIDI saves progress.
- Clear a level with three distinct passes. Twinkle needs one complete performance in C, followed by a separate level playing it from memory in D, F and G. Returning after a missed check can reopen the tricky section slowly. Completed levels come back for review after 1, 3, 7, 14 and 30 days.
- Attempts and recent MIDI use the local session backup, independently of Path, sight-reading and skill-tree credit. These checks measure the supplied examples. Try unfamiliar music regularly to see how well the skills transfer.

At `#/ear?lab`, choose a recording on your device. Set a short loop, slow it down and record a piano response. Compare the melody, bass and chords by ear. This tool uses local browser playback without uploading, transcribing or grading the file. The piano response lasts until you leave or change files.

## Music theory

Open **Music theory** from Tonight, Journey, Path or Practise. At `#/theory`, [42 lessons](../src/theory/course.ts) progress from finding middle C to rhythm, keys, harmony, voice leading, song form and chromatic chords. Use **All lessons** to search or jump to a topic. A direct link such as `#/theory?lesson=motif` opens a specific lesson.

1. **Explore** compares two musical examples. Hear a group on its own, play the keyboard or slow playback down. On the circle of fifths, selecting a tonic updates its notes, signature and relative minor.
2. **Predict** asks one question and explains the answer. Use **Explain the answer** at any time.
3. **Play** asks for notes or a progression in the indicated register. Screen taps accumulate a chord. On MIDI play its notes together. Rhythm lessons use a **Build** grid. Place the starts of the notes, listen over the low pulse and check the first mismatch. This checks rhythmic structure. Sight-reading and ear training also check timing against a click.

A first-try prediction and an unaided construction count as an independent application. A hint, revealed answer or correction gives practice and a chance to retry. The app remembers the lesson and exercise stage. Returning to an unfinished keyboard or grid task restarts that short task. Reviews become due after 1, 3, 7, 14 and 30 days as independent recalls accumulate across days. The course reports applications and recall, separately from Path credit and the skill tree.

Screen checks, grid work and a single writing draft are local theory records in settings. Only a keyboard take produces a MIDI study session. Both kinds of progress are in the existing backup. At `#/theory?write`, change a four-bar progression and its melody, transpose, compare with and without melody or practise either part on the piano. **Save draft** replaces the local draft. These creative exercises are for experimenting freely. The app identifies chord tones and suggests possible resolutions without judging musical quality.

## Improvisation

Open **Improvisation** from Tonight, Path, Practise or Journey. The [roadmap](roadmap.md) lists the 30 lessons, six projects and longer-term practice. Start at `#/improv`. **Hear an idea** models the prompt. **Start playing** counts in for one bar. Use the screen, typing shortcuts or MIDI. Change key, tempo, backing and lights under **Adjust**. Pause or press Escape to retake the current bar. A hidden tab also interrupts the take.

Each nonempty finished take goes to **My takes**. Hear both parts, isolate your line or compare with another take. For eight bars or more, choose a four-bar section to hear it at 75% speed. The app describes observable details, such as gaps, repeated notes and the timing of answers. Some prompts suggest a retry when a needed part is missing. Decide if the musical goal came through and choose **Yes, keep this**. That records a personal goal and schedules review after 1, 3, 7, 14 and 30 days as you revisit it on distinct days.

**Free jam** at `#/improv?jam` offers nine backing patterns, adjustable length and an option to use chords saved in the theory writing room. Takes store piano notes and timing locally. Screen takes and choices live in settings. MIDI performances create practice records and preserve recent raw events. Both use the existing backup. Only MIDI contributes to instrument sessions. Creative work stays separate from skill-tree and path passes. The app makes no judgment about artistic quality, velocity or pedal use.
