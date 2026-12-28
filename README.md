# THE MOON IS HUNGRY

First-person cosmic horror by BMG Studios. Runs in the browser on desktop and Android, built with Three.js.

**Playable now:** the intro, *The Moon's Awakening* (about 10 minutes). Chapters 1 to 8 are not built yet. See [DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md).

## Run it

```
npm install
npm run dev        # development server, also reachable from a phone on the same network
npm run build      # production build in dist/
npm run preview    # serve the production build
npm test           # plays the whole intro in a headless browser (run the build first)
```

`dist/` is a static site and can be hosted anywhere. `npm test` needs Playwright with Chromium.

## Controls

| | Keyboard and mouse | Touch |
|---|---|---|
| Move | W A S D | left thumb stick |
| Look | mouse | drag |
| Interact | E or click | round button |
| Move faster | Shift | push the stick to its edge |
| Journal | J | top right |
| Pause | Esc or P | top right |

English and Turkish. The game saves at every objective.

## Layout

```
src/core/          engine, quality tiers, input, audio, assets, save
src/player/        first-person controller and collision
src/gameplay/      interaction, dialogue, journal, object inspector
src/characters/    astronaut animation and head tracking
src/scenes/intro/  cabin, space, Moon, tentacles, stations, story, finale
src/ui/            HUD, menus, modals, touch controls
src/data/          English and Turkish text, list of voiced lines
tools/             Blender and Python scripts that built the assets
tests/             end-to-end tests
```

Asset sources are listed in [CREDITS.md](CREDITS.md).
