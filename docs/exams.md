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

## Passing a stage

- Pass all four papers within 14 days and the stage is **passed**.
- Pass a second set, on new material, at least 7 days later and it is **confirmed**.
- A paper you don’t pass opens again the next day with a new draw. One try a day keeps it a check rather than a drill.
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

`src/exam/plan.ts` holds the rules, `draw.ts` sets the papers, `notate.ts` writes passages out, `check.ts` marks them with the shared sequence grader, and `review.ts` and `pack.ts` handle teacher feedback. A pasted code is untrusted input and is validated field by field.
