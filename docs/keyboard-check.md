# Keyboard check

Open it from the Tonight page, from **Keyboard setup**, from the Workshop menu, or go to `#/check`. It takes about a minute. It finds out how late your sound reaches you, so the app never marks you late for it.

## Switching pianos

Open **Workshop → My piano** or `#/piano`. Choose **Switch to 88 keys** for A0–C8. Switch back to 61 keys for C2–C7. Lessons, sections, recordings and grades stay in the same history. If you change computers or browsers as well, export a backup from **Journey → Local data & backups** and import it before practising on the new device.

- **At the piano** try the same short phrase softly and then with a fuller sound. Find the new bass landing before adding pedal. You can keep the 61-key copies while adjusting to the new action.
- **On MIDI** check your lowest and highest keys. The optional touch and pedal tests look for changing attack velocities on middle C and a down–up sustain signal. Each size keeps a timing check. Recheck when changing devices or audio output.
- **In a piece** open a changed bar, switch between both scores and listen slowly. Match the notes to your print edition and save its page, bar and your own fingering. In Für Elise, start at bar 89. The written bass octave needs two keys where the smaller copy uses one.
- **When practising** choose **Add to Practise** to let the coach bring back open checks on 88 keys. The untimed MIDI check follows every group of main notes in the written octave. It leaves ornaments, timing and sound quality to other checks. For an acoustic piano, use a self-check or enter feedback from your teacher. Voicing and pedal each need a listening check. Changing the instrument or listening to an example never awards a pass.

Bar numbers follow the lesson, including written-out repeats. Ties from earlier bars may need a fresh attack when starting a bar alone. For imported music, notes beyond A0–C8 still move to a playable octave. Printed editions can differ in details such as ornaments, articulations and fingering.

## Why it matters

You play with the click you hear. If headphones or speakers delay that click by 150 ms, every note you play is 150 ms late, however good your timing is. The on-time window is 40 to 120 ms wide, so a perfect take can score 0% on the beat.

## The three steps

1. **Your keys.** Press the lowest key, then the highest. This catches a Transpose or Octave setting left on, which would make right notes look wrong.
2. **Your beat.** Tap one key with 16 clicks at 90 bpm. The app looks at the middle of your taps and how far they spread.
3. **One late note.** Tap 8 more and play one late on purpose. The app says which one it was. If it is wrong, **Copy what it heard** gives you the numbers to pass on.

| Your taps | What the app does |
| --- | --- |
| Within 20 ms of the click | Nothing to correct |
| Steady, and more than 20 ms late | Takes that delay off every note |
| Steady, and up to 60 ms early | Allows for it. Most people tap a little early |
| Steady, and more than 60 ms early | Asks you to try again, because that is usually hurrying |
| Uneven, drifting or too few | Asks you to try again, and changes nothing |

**Try it on screen** shows how it works without a keyboard and saves nothing. **Stop correcting** sets the allowance back to zero.

If a timed take is evenly late or early by 40 ms or more, a note under the result suggests the check. Uneven takes never show it.

## What it cannot do

- It cannot tell a slow headset from a player who is always late by the same amount. Tap with the click, not after it.
- It fixes the marking, not the wait before you hear your own notes. Wired headphones or the Mac's speakers fix that.
- It is right for the headphones or speakers you used. Run it again when you change them.

## How it is stored and used

The result is saved as `settings.keyboard`. It belongs to this computer, so restoring a backup keeps the check already made here.

Every timed screen gets its beat grid from [the audio session](../src/audio/index.ts). `session.shiftMs` moves that grid, so one number corrects them all and no grader knows about it. The [measuring code](../src/keyboard/measure.ts) is separate from the screen and has [its own tests](../src/keyboard/measure.test.ts).

## The two clocks

The sound and the keyboard run on different clocks. The app measures the gap between them when sound starts. That gap changes if the sound pauses, for example when the Mac sleeps or a headset drops out. The app used to keep the old number, so every later take could be marked seconds out until you reloaded. It now checks the gap again before every count-in and corrects it if it has moved by more than 6 ms.
