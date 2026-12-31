# nitro-storm-full-game-reconstruction

**SUBJECT ZERO-TWO**: a first-person 3D horror game for one player or two online. Two friends are test subjects in the Marrow Institute, Site Kelder, under the Arctic permafrost. Six chapters, thirteen real-time cutscenes, four endings. English voices, Turkish subtitles; menus in Turkish or English. Runs in desktop and mobile browsers.

The setting, organisation, creatures, script and sound are original. The game does not use SCP Foundation names, designs or text.

## Run it

```bash
npm install
npm run build
npm start          # http://localhost:8080
```

Development: run `npm start` for the co-op server and `npm run dev` for the client.

From the ZIP: install [Node.js](https://nodejs.org), then double-click `start.bat` (Windows) or run `./start.sh` (Mac, Linux). No build is needed.

## Android

`android/build.sh` makes `out/SubjectZeroTwo.apk` (Android 7 or later) and `tools/zip.sh` makes the ZIP. Singleplayer works offline. For co-op, start the server on a computer on the same Wi-Fi and type the address it prints into **Online Co-op > Server address** on each phone, or use the address of a hosted server. Updates must be signed with the same keystore.

## Online co-op

Co-op goes through `server/index.js`, a WebSocket relay that also serves the built game. To play over the internet, host it somewhere that supports Node or Docker (`Dockerfile` and `render.yaml` are included). A static host such as GitHub Pages can only run singleplayer.

- **Online Co-op > Create Room** gives a five-character code and an invite link.
- One player's browser runs the world and the other follows it. If that player drops, the partner takes over and AI plays the missing friend until they rejoin.
- `VITE_SERVER=wss://host/ws` at build time, or `?server=wss://host/ws`, points the client at another server. `ALLOWED_ORIGIN` on the server limits who may connect.

## Controls

| | Keyboard and mouse | Gamepad | Phone |
|---|---|---|---|
| Move / look | WASD / mouse | sticks | left stick / drag the right side |
| Use, hold | E or right mouse | A | KULLAN button |
| Sprint / crouch | Shift / C or Ctrl | LB / B | KOŞ / ÇÖMEL buttons |
| Torch, battery | F, R | X, d-pad down | buttons |
| Shoot, throw a can, heal | left mouse, G, H | RT, RB, d-pad up | buttons |
| Tell your friend to wait or follow | X | d-pad left | speech button |
| Belongings | Tab or I | Y | bag button |
| Skip a cutscene | Space | B | Geç button |

## Tests

```bash
node tools/pack.mjs                                       # optional: singleplayer page in page/, few files
npm test                                                  # rules, map, story, server
npm run build
export NODE_PATH=$(npm root -g)                           # needs a global Playwright
node tools/playthrough.mjs <collapse|director|together|alone> [en|tr] [god 1|0] [easy|normal|hard]
node tools/coop.mjs                                       # two browsers through the real server
node tools/mobile.mjs                                     # phone layout and touch
node tools/controls.mjs                                   # presses every key and touch button
node tools/flow.mjs <solo|director|alone>                 # saves, settings, subtitles, co-op endings
node tools/mix.mjs                                        # measures the live audio mix for clipping
node tools/cinema.mjs med                                 # renders every cutscene shot to contact sheets
```

## Where things are

- `src/sim.js`: all game rules, creatures and story. No rendering, so the browser, co-op host and tests share it.
- `src/layout.js`, `src/text.js`: the map, and every line in both languages.
- `src/gfx/`, `src/audio.js`, `src/input.js`, `src/ui.js`, `src/main.js`: the client.
- `src/scenes.js`, `src/cine.js`: cutscene shot lists and the camera director.
- `tools/build-audio.py`, `tools/build-voice.py`: sound bank and voices.
- `tools/build-props.mjs`, `tools/build-chars.mjs`: asset preparation.

See [CREDITS.md](CREDITS.md) for asset sources and licences.
