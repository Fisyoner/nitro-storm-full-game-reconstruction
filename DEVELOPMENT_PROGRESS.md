# Development progress

## Done

**Intro: The Moon's Awakening.** Playable from start to end.

- Wake up aboard PERIGEE-4, explore the cabin freely, talk to Halvorsen (they answer differently at each step)
- Find the fuse, read the checklist, restore Bus B in the right order
- Tune the comms receiver to the Selene-7 carrier
- Aim and zoom the telescope to find the satellite, then watch the Moon take it
- The Moon turns, the call to Ground is cut off, the ship loses power, closing cinematic
- 16 voiced story lines; the hints Halvorsen gives when asked again are subtitles only
- Six objects to inspect, two documents, a journal

**Systems**

- Keyboard and mouse, touch stick and buttons, landscape and portrait
- Checkpoint at every objective, Continue from the title screen
- Settings: language, graphics, sensitivity, volume, voice, subtitles, inverted look, camera shake
- Three graphics tiers with automatic resolution scaling
- English and Turkish text

## Tested

`npm test`, in headless Chromium with software rendering:

- `play`: the whole intro with keyboard walking and real menus, from New game to the end card
- `resume`: every checkpoint can be continued
- `touch`: stick, look, buttons, breakers, telescope, in a phone-sized Turkish session
- `ui`: menus, settings, every inspectable object, journal, pause

Scene cost standing in the cabin, looking aft: about 200,000 triangles and 25 draw calls on Low, 300,000 and 39 on High, shadow updates excluded.

## Not tested

- Real phones. Frame rate on a mid-range Android device has not been measured.
- Safari and Firefox
- How the voices and sound mix feel by ear

## Known issues

- Voice is English only; the Turkish version keeps it, with Turkish subtitles
- Halvorsen moves between the seat and the window while the player is at the telescope; there is no walk animation
- The breaker panel and receiver open as 2D panels over the 3D station

## Next

1. Chapter 1, One Year Later: collapsing Earth, first survivors (Jiri, Alex, Maya, Noah, Lena)
2. The Hospital
3. The Pull
4. The Signal
5. The Double
6. The Observers
7. The Silent Giants
8. The Moon Is Hungry

Each chapter becomes its own folder in `src/scenes/`. It needs the same interface as `IntroScene`: `load`, `start(step)` and `update`. `src/main.js` currently starts the intro directly, so a chapter selector is the first thing Chapter 1 needs.
