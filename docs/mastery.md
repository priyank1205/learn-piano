# Adaptive daily practice

Connect your keyboard and tap **Practise**. **Tonight → Adjust today’s plan** shows one suggested focus. Change it for this session or choose **3 min** for a shorter visit. The **Why this plan?** panel on that page and on **My roadmap** shows what the coach noticed.

## Your skills

Open **Path → Check your skills** or [Your skills](#/roadmap?skills). Start with the one suggested action or open a skill to inspect the evidence. The stage selector changes the goals you are looking at. It leaves your starting points alone.

**Check or change my level** opens a trial for one skill at a time. Choose a stage, try its first lesson and use the result to stay there or try another stage. A setup check on MIDI can suggest a trial for ear training, technique or theory. Personal stage choices override that suggestion. You can also choose **Start here** directly, or return to **Use path starting point**. The selection applies to that course and its daily turns. Earlier history remains visible. A new choice takes priority over earlier unfinished work.

| Skill | What meets a lesson goal |
| --- | --- |
| Sight-reading | Three different successful first reads on MIDI |
| Ear training | The lesson’s required number of different successful listening prompts on MIDI |
| Music theory | A correct first prediction and application without mistakes or hints |
| Improvisation | An idea you chose to keep with key lights off |
| Technique | A successful independent MIDI check you marked comfortable |
| Musicality | An independent listening check and a clear piano review from you, a listener or a teacher |

A lesson can count in its course before it meets the extra goal for a stage. In particular, a kept improvisation with lights and a listening exercise without a piano review remain useful course work. No single trial certifies a whole stage. A review can go back to an easier exercise without erasing the highest stage demonstrated in that skill.

**Stage mastery** combines all six sets of goals, the path lessons and repertoire, the [performance programme](performance.md#stage-programmes) and the four [stage papers](exams.md). You can continue your path while filling gaps. The course does not certify artistic quality. The keyboard cannot report movement or touch.

**Try it in a piece** appears after you start a skill. Reading, ear, theory and improvisation use a short passage with the selected skill active. Technique opens the corresponding performance project and musicality opens the score shaping exercise. Only saved evidence changes the plan.

## How the coach decides

- **Skill gaps.** The coach compares your working positions with the current piano stage. An easier review leaves your forward position intact. A recent exam miss or a bar you needed help with can bring the skill forward. A clean return to the same bar and hand clears that signal. On a tune or set piece day, the coach can give one specific prompt for the focus skill.

- **Warm up.** Path, Technique and Musicality share this slot with recall and song work. A scheduled song assignment or a gentle return takes priority. A preferred course can take the next eligible warm-up. Both courses have an opt-out. A same-day request to rest rules out another technique warm-up.
- **Early stages.** In stages 1 to 3 the path takes about two warm-ups in three, and no more than one of those looks back. A course that needs a repair can still step in.
- **Tunes.** In stages 1 to 6 a [tune](tunes.md#on-the-path-and-in-daily-practice) can lead the session in place of the course lesson. A repair waits for one tune at most.
- **Set pieces.** In stages 6 to 9 a [set piece](set-pieces.md) leads two sessions in three. A slip inside a piece is repaired in the piece.
- **Moving on.** After a look back, the path, technique and musicality each take a step forward, and the course lessons take two. Otherwise there is always a review due and the next lesson never comes.
- **Taught first.** A piece only asks for a skill that has had its first lesson. For a new player, the daily note review asks for C, D and E in stage 1, the other white keys in stage 2 and black keys from stage 4. A strong first assessment, or finding two black keys by name, lifts that limit. Free drills are unchanged.
- **Keep going.** In daily reading and ear training, a passed page or sound leads into the next until the level is done.

[Simulated learners](../src/daily/learner.test.ts) who pass 40 to 65% of things first time, and who miss days or weeks, have to finish the whole path on the daily plan alone.
- **Focus.** The coach uses recent independent attempts, pending work, reviews, goals and time since the last completed turn. It chooses one of sight-reading, ear training, theory and improvisation. After five other turns, the longest-waiting skill gets priority. Skipping a lesson adds no attempt.
- **Practise at a manageable pace.** Two recent difficult checks can slow the daily phrase. Three consecutive clean unaided final takes in that skill can raise its starting tempo. A recurring pulse problem can bring rhythm practice forward. Slow recall uses the player’s latency settings and the last eight relevant prompts within 21 days. Three quick correct answers clear that signal.
- **Apply it.** A successful check or a kept musical idea can bring the same skill into a bar of music on the next visit. A more urgent review or repair can take priority. **Back to focus** opens the lesson. **Continue daily** rejoins the session. The recap links back to the passage.
- **Choose the bar.** A pinned goal narrows the search. An open note marked for follow-up, the same slip in comparable MIDI performances, a recent slip or a bar that needed help can lead back to a specific passage. A clean performance under the same selection clears its latest detected problem. Mark personal feedback done separately. Once you finish the studies in a stage, the coach can point you to its required piece. Otherwise it can offer a fresh bar or a stage match, favouring suitable saved pieces after a full run.

- **Bring a passage back.** The [Performance studio](performance.md) can supply a two-minute focus in a full session. A recurring MIDI slip can lead to a short loop. A due recall of up to 48 changes can return with the note prompts hidden. A manual focus, scheduled skill review, rest or gentle return takes priority.

The plan is derived on this device from existing progress and preferences. Daily screen previews are temporary. Guided practice, independent checks, listening choices and personal observations remain separate. The instrument cannot verify posture, fingers, intention or expressive control from fixed-velocity note messages. The practice plan is a recommendation. A teacher and performance feedback remain important for advanced work.

## Repertoire

**Songs** includes 260 entries across nine suggested stages. The original 15 are joined by eight beginner miniatures and 237 practice editions, including movements, studies and seven Chopin études. Each entry has an eight-bar introduction. The six original long courses and 237 new practice scores give 243 longer paths.

- Try **My stage**, search by composer, title or opus, or filter by level, skill, genre or mood. Search ignores accents. Save pieces to **My repertoire** without changing your goal. Bookmarks are included in local backups.
- **Set as dream song** pins one piece. Choose the short study for a gentler introduction. Previews in the library play the short study. **Practice score** opens hand practice, section joins, a run, bar activities, recordings and a link to the sheet music.
- The level is an estimate for selecting material. A short study simplifies octaves, rhythm and texture. It has its own progress. The 61-key setting moves outlying notes by octaves and can merge unisons. Longer playback uses written pitches. The [original courses](classical.md) retain their individual markings and checkpoints.

## Editions and sources

The new practice scores use two-staff MIDI editions marked Public Domain in the [Mutopia Project piano catalogue](https://www.mutopiaproject.org/cgibin/make-table.cgi?Instrument=Piano). Each [catalogue entry](../src/song/editions/editions.json) records its Mutopia ID, composer, title and source path. Practice bars start at the MIDI origin. Pickups, repeats, held notes and numbering can differ from a printed edition. The staff with higher average pitch supplies the right-hand line. Check hand assignments and interpretation against the linked score. Tempos are fixed for practice.

To rebuild from the selected originals, put the MIDI files in one local folder and name each file by its catalogue ID, for example `914.mid`. Run `python3 scripts/prepare_repertoire.py /path/to/folder`. The [converter](../scripts/prepare_repertoire.py) writes short studies, per-hand attack counts and local note files by stage. The browser loads a stage’s note data on demand and decodes each score once. Playing does not contact Mutopia.
