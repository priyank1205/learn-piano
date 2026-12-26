# Your plan: week, month and year

Open `#/planner` from the roadmap or Home. Everything on the page is worked out from your saved practice each time you open it. Choose your usual days, session length and emphasis. Change the time or who is available for a single day in **Practise → Adjust today**.

## Week

Each day you picked has a focus. Today’s comes straight from the [daily coach](mastery.md). Later days rotate through the other skills, and the coach adjusts them when you get there.

- A focused rehearsal, review or check gets its own time. The week shows near-term performance preparation and the next eligible day for a teacher recheck. A planned assignment adds no minutes to your record.
- On regular days the first 10 minutes are the daily session. Longer plans can add technique, endurance, your piece or musicality. In stages 6 to 9 the blocks go to [set pieces](set-pieces.md), and the usual length is 30 minutes. You can choose up to 60.
- **Give more time to** puts that skill on every other day and raises it in the daily coach. Repairs still come first, and the rotation still brings back whatever has waited longest.
- One [exam paper](exams.md) appears on the last day of the week when there is a taught stage to check.
- A day without practice is shown as free. Nothing is counted as missed and nothing carries over.
- Today is only called free if you chose your days and left it out. Home then says the same. Until you choose, today always has a session.
- After four or more days away, the first two days are familiar material only. A request for rest takes all keyboard work off today’s recommendation.

## Month

Goals start from where you were when the month began: path steps, one or two courses and the exam under way. An active concert studio can add a milestone using its own evidence. The amount comes from your pace. As the month runs out, a goal shrinks to what still fits, so it never becomes a backlog.

## Year

The year adds up the steps left in each stage and divides them by your weekly pace. A step in a later stage counts for more, because it takes more sessions.

- Pace blends a cautious guess with your last eight weeks. After about 12 practice days, your own record outweighs the guess.
- Dates are ranges, from 0.75 to 1.6 times the estimate. They widen with distance.
- The stage you are in is always listed, even when it runs past 12 months.
- For stages 6 to 9 the page also gives [typical hours](set-pieces.md#how-long-it-takes) and what they mean at your own pace.
- Each stage lists a piece and its exam. A dream song is placed in the stage where it fits.

The concert milestones below the stages show the checks completed in each active studio, including after the last stage. Open a milestone for the next exercise and evidence.

**What the dates mean** · They estimate when you might finish the steps in this app. They don’t predict how well you will play. The weights are guesses and should be tuned once there are a few months of real practice to compare.

## In the code

`src/planner/plan.ts` has three pure functions, `weekPlan`, `monthPlan` and `yearPlan`. `planDay` in `src/daily/schedule.ts` selects the day’s focus. It combines the timed lesson in `src/daily/coach.ts` with the studio options in `src/daily/studios.ts`.
