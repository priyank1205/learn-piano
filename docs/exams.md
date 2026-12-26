# Stage exams and teacher reviews

Lessons check material you have practised. An exam checks whether the skill travels. Open `#/exam` from the roadmap, Home or your plan. It opens on the last stage you finished. If you joined the path at a later stage, it starts with that one and never sends you back to a stage you skipped.

## Preparing for a paper

Open **Practise before the paper** on the exam overview or the paper’s opening screen. For technique, choose the hand and pattern, then use **Guide me** to hear and practise short groups. The first stage starts with the left little finger on C below middle C. In stage three you can work on G and D major as well as C. Sight-reading and ear links open the specific levels that feed the paper. For unseen music, rehearse scanning and counting in with a familiar stage piece.

Preparation is optional. The exam draw happens only when you start a paper. The first stage uses the treble staff for sight-reading and unfamiliar pieces. The bass staff enters in stage two.

## Four papers

| Paper | What you get | To pass |
| --- | --- | --- |
| Technique | The name of one pattern from the stage. No key lights, no example | 90% of notes, 85% on time |
| Sight-reading | A new page and 30 seconds to look at it | 90% of notes, 85% on time |
| Unseen piece | A passage from a piece you haven’t opened here, and 3 minutes with it | 90% of notes, 80% on time |
| Playing by ear | Fresh rounds with a limited number of listens | 75% |

Each paper is one take. Stopping, leaving the page or losing the keyboard throws the take away and saves nothing.

## After a missed paper

Choose **Practise this change** or let **Practise** bring it back. The coach saves up to five moves around a slip on the paper you just played. For ear papers it picks the round that most needs work. Earlier results without a saved passage use a labelled **Similar example**.

1. **Isolate one change.** Tap a rhythm on middle C, connect two notes or build a chord from the bottom up. The feedback describes what the keyboard heard. A steady offset also suggests checking keyboard timing.
2. **Put it back together.** Play the short group cleanly without key lights. Timed passages start at 80% speed. For reading and unseen music, play the printed bar and count the rests around the change.
3. **Come back another day.** Play the group cleanly at the original pace without lights or a demonstration. Ear checks give you one listen and hide the notes. If you’re picking out a bass line, you still hear the tune above it. This opens a new paper. If more than seven days pass before you take it, repeat only this short check.

If the group slips, the coach uses the new mistake to change the exercise. Two unsuccessful turns on that paper in one day pause it until tomorrow. You can keep practising other music. Only saved MIDI turns move the practice steps forward. Screen trials, reflections and practice never earn a paper pass.

## Passing a stage

- Pass all four papers within 14 days and the stage is **passed**.
- Pass a second set, on new material, at least 7 days later and it is **confirmed**.
- Each paper allows one attempt per day. A missed paper reopens after the short practice sequence above.
- Exam results stay out of the path, the technique course and the reading and ear levels. They never tick a lesson.
- A missed paper raises that skill in the [daily coach](mastery.md) for two weeks. It stays below a repair.

**Trial run on screen** shows how a paper works without a keyboard. It is graded and never saved.

## What “unseen” means

The app excludes pieces that appear anywhere in your history: songs, bar practice, recordings, saved pieces, your dream song and earlier papers. It can’t know what you learned elsewhere. If every suitable piece at a stage has been opened, the paper sets a newly composed page instead.

The passage is written out from the practice edition with one voice per hand on a sixteenth-note grid. Passages that need a second voice, ornaments, tuplets or keys outside the 61-key range are skipped. It is a reading copy, not a replacement for the score.

## Ask a teacher

The keyboard sends one fixed velocity, so the app never marks dynamics. It can’t hear phrasing, style or tension either. A person can.

1. Open `#/exam?review`. Pick up to five takes and choose **Download the review page**.
2. Send the file yourself. It is one HTML page that plays your takes in any browser and works offline. It holds only the takes you picked. Nothing is uploaded.
3. Your teacher marks six areas from 1 to 4, writes what works and one next step, and copies a short code.
4. Paste the code. The review is stored in this browser and joins your backups. A next step about a particular take also appears as a teacher’s note in your [portfolio](portfolio.md).

You can also fill in the same form together at the piano. The lowest mark in the latest review becomes a block in [your plan](planner.md).

## In the code

`src/exam/plan.ts` holds the rules, `draw.ts` sets the papers, `notate.ts` writes passages out, `check.ts` marks them with the shared sequence grader, and `recovery.ts` derives the next practice turn from saved attempts. `review.ts` and `pack.ts` handle teacher feedback. A pasted code is untrusted input and is validated field by field.
