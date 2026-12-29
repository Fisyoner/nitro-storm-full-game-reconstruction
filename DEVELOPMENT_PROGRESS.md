# Development progress

## Done

The whole game is playable from New game to the credits.

| | What the player does |
|---|---|
| Intro: The Moon's Awakening | Restore power on PERIGEE-4, tune the receiver, find the satellite, watch the Moon take it |
| 1 One Year Later | Wake in the container settlement, meet the five others, fuel and start the generator, close the shutters |
| 2 The Hospital | Close blinds on the Turned, restore power, find the keycard and code, take the kit, walk out quietly |
| 3 The Pull | Cross the causeway, holding on each time the Moon lifts everything loose; keep Lena talking |
| 4 The Signal | Power the listening station, steer the dish, tune and decode the message |
| 5 The Double | Two Alexes: question both against the camp's papers, then get out of a corridor that repeats |
| 6 The Observers | Open the dome, set the orrery, look at each planet through the telescope |
| 7 The Silent Giants | Plant three beacons on the salt, standing still while the giants look |
| 8 The Moon Is Hungry | Raise the transmitter, be taken up, reach the heart, choose. Two endings |

- Checkpoint at every objective, chapter list on the title screen, credits
- Documents, inspectable objects and a journal in every chapter
- 174 voiced lines in the chapters, 16 in the intro
- English and Turkish text; keyboard and mouse, touch; portrait and landscape
- Android APK, offline, landscape, back button supported
- Five graphics settings (Low, Medium, High, Ultra, Cinematic) and Auto, with automatic resolution scaling. Auto never picks Ultra or Cinematic

## Bugs found and fixed in the final pass

- Ch 2: a wheelchair blocked the only door to Ward A, so the chapter could not be finished
- Ch 2: closing a blind next to a Turned got the player caught almost every time
- Ch 3: the swell drowned the causeway
- Ch 6: the telescope could not be steered by mouse or touch
- Ch 7: Lena never appeared, and the beacon rings did not move on to the next one
- Ending captions touched the screen edges
- Two Turkish labels were missing; unused models were being downloaded

## New in 1.0.3

- High, Ultra and Cinematic use a film pipeline (`src/core/Cinema.js`): contact shadows in corners, a colour grade for each chapter, controlled bloom
- Ultra adds light in the air cut by the real shadows, glow round lamps, floor reflections (strongest in the hospital and on the causeway), shadows from the nearest lamps, sharper sun shadows, a more detailed Moon, more stars and dust
- Cinematic adds more samples, stronger grade and bloom, vignette and light film grain
- Low and Medium are drawn as before
- If the graphics context is lost on High or above, the game comes back on Medium

## Fixed in 1.0.2

- Ch 3: finishing the winch during a pull killed the player in the middle of the dialogue and mixed up the chapter
- Ch 3: opening the journal during a pull could kill the player; talking to Lena during a pull did nothing
- Ch 2: the player could be caught during the dialogue after taking both medical items, and a save with both items never reached the escape
- Ch 2: the surgeon's card came back after a death; the escape now says that running wakes the Turned
- Ch 7: Lena showed a talk prompt that did nothing on the way back
- All: with a panel open and the game paused, Android's back button closed the panel instead of the pause menu
- Ch 3 and 7: companions could end up following twice after a retry

## Fixed in 1.0.1

- Selene-7 receiver (and the Chapter 4 receiver) was close to impossible on a phone: three sliders had to be right at once, and the bar stayed empty until they were. Each slider now has its own meter and locks by itself
- Telescope and Chapter 4 dish: wider tolerance for thumbs

## Tested

`npm test`, in headless Chromium with software rendering:

- `content.mjs`: every text key in both languages, voice file, sound and model the code names exists
- `intro.e2e.mjs`: whole intro, every checkpoint, touch controls, menus
- `chapters.e2e.mjs 1..8`: each chapter from its first step to its last, walking around the real collision (`ENDING=answer` for the other ending)
- `chapters.e2e.mjs resume1..resume8`: all chapter checkpoints, in Turkish, on a phone-sized touch screen

- `TOUCH=1 node tests/chapters.e2e.mjs 1..8`: the same playthroughs on a phone-sized screen, walking and interacting only with the on-screen stick and buttons (the view is turned by the test, and the Chapter 4 sliders are set by script; `signal.e2e.mjs` covers those by finger)
- `signal.e2e.mjs`: receiver, telescope and dish worked only by finger drags on a phone-sized screen
- `monkey.mjs`: messy play at every checkpoint (random order, early release, back, pause, journal); the game must always give control back
- `RELOAD=1 node tests/chapters.e2e.mjs 1..8`: the page is closed and continued at every step
- `panels.e2e.mjs`: every puzzle panel and document at three phone sizes in Turkish: nothing off screen, covered or cut
- `graphics.e2e.mjs`: one view of every chapter at all five settings: no shader errors, not black, burnt out, washed out or much darker than Medium
- `Q=cinematic node tests/chapters.e2e.mjs 1..8`: the full playthroughs on Cinematic
- `regress.e2e.mjs`: bugs found once stay fixed
- `apk.e2e.mjs`: the game runs from the files inside the APK, with back button, pause, sound and saving

## Not tested

- The APK on a real phone or emulator: the Android shell itself has been built, signed and checked, never launched
- Real phones in general. Frame rate on a mid-range Android device has not been measured. The heaviest view on Low is Chapter 7, about 900,000 triangles and 66 draw calls
- Ultra and Cinematic on a real graphics chip, phone or PC: only software rendering was available, so speed and heat are unknown
- Safari and Firefox
- How the voices and sound mix feel by ear

## Known issues

- Voices are English only; Turkish has subtitles
- Survivors do not walk around; they change place between scenes
- Chapter voices are synthetic and flatter than the intro's
- Puzzle controls open as 2D panels over the 3D equipment

## Next

1. Play on real Android phones and tune Chapters 3 and 7 for frame rate
2. Listen through the whole mix
3. Check licence terms in CREDITS.md before selling the game
