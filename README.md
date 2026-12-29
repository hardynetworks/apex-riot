# Apex Riot

A 3D kart racing game for up to 12, played in the browser with real people, voice and cameras. It has its own name,
drivers, tracks, art and sounds.

* **Modes**: Grand Prix (four tracks), single race, balloon battle and time trial, at 50cc, 100cc, 150cc or 200cc.
* **Racing**: drift for blue, orange and purple sparks, 22 items in two slots, coins, slipstream, rocket starts, tricks,
  gliding and magnet roads that run up the wall.
* **Lobby**: pick a driver and kart, get ready, chat, talk and turn cameras on. Computer drivers at four levels fill the
  empty places, and take over a kart whose driver has gone quiet.
* **Cameras**: a card over each kart, a side strip, both, or off.
* **Ranked**: Grand Prix, Single race and Balloon battle ladders, with the full item set and two or more people.
* Keyboard, touch and game controllers. Friends can watch (`#watch=`), a TV can show the race (`#tv=1`), and a
  dropped player's kart is kept for 5 minutes.

## Layout

| Package | What |
| --- | --- |
| `packages/rules` | The race engine in plain JS, with no drawing: tracks, karts, items, computer drivers, points. The server and every page run the same code. |
| `packages/server` | Colyseus server: lobbies, races, signed results to the launcher, voice tokens, the time trial board. Also serves the built page. |
| `packages/client` | Vite + three.js page: lobby, garage, race, results, podium, rankings. |
| `packages/launcher-mock` | A small dev launcher (sign-in, settings, ratings) for local play. |

## How online racing works

The server runs the race at 60 steps a second and is the only judge. Each page sends its button presses, numbered by
step, and gets the state of the race 20 times a second. To make driving feel instant, the page runs its own kart a few
steps ahead with the same engine, and replays its unconfirmed presses on top of every update (`src/net.js`).

The launcher contract is in [`docs/launcher-sync.md`](docs/launcher-sync.md). In production the game runs as its own
container behind the launcher at `/play/apex-riot/` (see the launcher repo's `games/apex-riot/`).

## Develop

```bash
npm install
npm run dev      # dev launcher :4000, game server :2567, page :5173 (dev name sign-in)
npm test         # race engine + server tests
npm run build
```

`RACE_SPEED=12` on the server runs races twelve times faster, for tests.

Docker: `docker build -f deploy/Dockerfile --build-arg VITE_BASE=/play/apex-riot/ .`
