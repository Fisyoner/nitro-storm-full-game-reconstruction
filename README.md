# THE MOON IS HUNGRY

First-person cosmic horror by BMG Studios. Runs in the browser on desktop and Android, built with Three.js.

The intro and all eight chapters are playable from start to finish, with two endings. Status and known issues: [DEVELOPMENT_PROGRESS.md](DEVELOPMENT_PROGRESS.md).

## Run it

```
npm install
npm run dev        # development server, also reachable from a phone on the same network
npm run build      # production build in dist/
npm run preview    # serve the production build
npm test           # checks all text and assets, then plays the whole game in a headless browser (run the build first)
```

`dist/` is a static site and can be hosted anywhere, in any folder. It has to be served over http; opening `index.html` as a file does not work. `npm test` needs Playwright with Chromium.

## Android app

`android/` is a small full-screen shell that carries the whole game inside the APK and works offline (Android 8 or later). After `npm run build`:

```
ANDROID_JAR=... KEYSTORE=... KEYPASS=... android/build.sh THE-MOON-IS-HUNGRY.apk
node tests/apk.e2e.mjs THE-MOON-IS-HUNGRY.apk
```

Raise `version` in `package.json` for every release and always sign with the same key, or phones refuse the update. The key is not in this repository.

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
src/world/         scene kit, sky, planets, sea, weather, crowd, cavern
src/scenes/chapters/ one file per chapter
src/scenes/intro/  cabin, space, Moon, tentacles, stations, story, finale
src/ui/            HUD, menus, modals, touch controls
src/data/          English and Turkish text, list of voiced lines
tools/             Blender, Python and voice scripts that built the assets
tests/             end-to-end tests
```

Asset sources are listed in [CREDITS.md](CREDITS.md).
