# Avatars Battleverse

[Play in your browser](https://questgalaxy-battleverse.kazimakgul.workers.dev/)

A 3D platform fighter built with PlayCanvas, TypeScript and Blender. Pick Volt, Fury, Aero, Ion or Blaze and knock opponents off floating arenas. The higher a fighter’s damage percentage, the farther a hit sends them flying.

![Battle setup, home screen and eight fighters in action](docs/battle.jpg)

## Play

Use landscape mode on mobile. **Battle** puts one local player against up to seven bots. Choose a hero, arena, bot skill and whether to enable arena events. Larger matches reuse heroes with alternate skins. The dedicated server also offers private rooms and ranked duels.

| Mode | Goal |
| --- | --- |
| Last Standing | Keep at least one of your two lives while eliminating your rivals. |
| Team Battle | Fight on the blue team in 2v2, 3v3 or 4v4. |
| KO Rush | Score the most knockouts in 60 seconds. Unassisted falls cost one point. |
| Mayhem | Collect relics and survive a changing arena. |
| Giant Battle | Fight at 135% scale. |
| King of the Hill | Occupy the moving beacon alone for the longest time. |
| Sudden Death | Stay alive with 300% starting damage and one stock. |
| Boss Raid | Take all stocks from the giant P2 before time runs out. |
| Tournament | Win three rounds. Other bracket results are randomized. |
| Survival | Stay alive for two minutes against waves of stronger rivals. |
| Duel | Play one-on-one with cinematic Ultimates. |
| Arcade | Beat five rivals to unlock a skin. |
| Story | Follow the gates to the right and defeat each world’s boss. Collectibles and side caves are optional. |

In elimination matches, the two-minute time limit breaks ties by remaining lives, then lower damage. Eliminated players can watch the rest of the match.

| Action | Touch | Keyboard |
| --- | --- | --- |
| Move and aim | Left stick | WASD |
| Jump | Double chevron, tap again in midair | Space |
| Attack | Fist, hold to charge | J |
| Special | Lightning bolt | K |
| Guard or dodge | Shield, optionally with direction | L |
| Pause | Pause button | Escape in battle, P in Story |

## Run locally

Use Node.js 24 and npm. The checked-in game assets and animation tracks are ready to run. Progress is saved in the browser.

```sh
git clone https://github.com/QuestGalaxy/Avatars-Battleverse.git
cd Avatars-Battleverse
npm ci
npm run dev
```

Open the address Vite prints. Use a browser with WebGL 2. To check the production build and offline support, run the following commands.

```sh
npm test
npm run validate
npm run build
npm run preview
```

Deploy the contents of `dist/` at the root of an HTTPS site. The service worker caches files after the first successful load. On macOS, `npm run lan` also starts a Wi-Fi preview and writes a QR code to `proof/volt-qr.png`. The LAN server uses macOS networking tools.

## Browser checks

With the preview running, install Chromium and run the mobile tests in another terminal. The capture scripts were developed on macOS with Metal.

```sh
npx playwright install chromium
mkdir -p proof/v43
export URL=http://localhost:4173/
node brawl43.mjs
node small43.mjs
node offline43.mjs
```

## Source guide

- `src/brawl.ts` handles bot targeting, scoring, team membership and elimination. `src/duel.ts` and `src/sim.ts` implement combat and movement.
- `src/saga.ts`, `src/story.ts` and `src/storyScene.ts` implement campaign progression, controls and presentation.
- `src/render.ts`, `src/pose.ts` and `src/fx.ts` handle materials, skeletal animation and effects.
- `art/` contains Blender scenes and authoring scripts. `public/` contains runtime models, backgrounds, icons and audio.

### Art pipeline

Run Blender scripts from the repository root. They overwrite the corresponding scenes and exports. Blender 5.3 was used for the current assets. To regenerate the hero rigs and animation tracks, run the following commands in order.

```sh
for script in build roster refine articulate motion expressions; do
  blender -b -t 4 --python-exit-code 1 -P "art/$script.py" || exit 1
done
```

Arena geometry comes from `art/arenas.py`. Campaign scenes come from `art/heartworld.py` and `art/skyfall.py`. The game ships with a rendered voice sheet. Regenerating it requires Python, kokoro-onnx, NumPy, SciPy, SoundFile, a Kokoro ONNX model and its voice bank. Pass the model and voice bank paths to `art/voices.py`. Model weights are not distributed here.

## Credits

PlayCanvas and Montserrat are distributed under their respective [MIT](licenses/PlayCanvas.txt) and [SIL Open Font License](licenses/Montserrat.txt) terms. The sky artwork was generated with OpenAI ImageGen. Voice clips were synthesized using Kokoro. Dependency versions are pinned in `package-lock.json`.

## License

The original source code is available under the [MIT License](LICENSE). Game artwork, models, audio, screenshots and animation data are covered separately in [ASSETS.md](ASSETS.md).


## Arena routes and mobile controls

Choose Small, Medium, Large or Massive in Battle. Scout arena displays the platform paths and starting positions. With arena events enabled, hold up on a launch pad or hold down in a portal. Hold up near an outer wall during a fall, then jump to kick back toward the stage. The upper platforms shift when a crowd drops to two fighters. Try Expert and Legendary opponents to practice changing escape routes.

Pause a local match and choose Move controls. Drag each control or use the arrow keys, then save the layout for this browser.

## Battle server

Use Node 24, run `npm ci`, then `npm run build` and `npm run online`. Open http://127.0.0.1:5110 and choose **Battle → Online**. To share a match on a trusted LAN, set HOST to the computer's LAN address before starting the server. Static hosting alone supports local battles.

For a private match, set the arena and number of fighters first. Choose Team Battle for even teams of four or more. Share the room code with the other players. Each slot uses the next hero in roster order. The room starts when every slot has loaded. Ranked matches pair two players on the same server. Arena events and relics are disabled online. The match continues when a player opens the menu.

The server uses a 120 Hz simulation, 30 Hz state updates and up to 12 ticks of input rollback. The ladder uses anonymous browser identities and stores results in .ratings.json (override with RANK_FILE). An active match holds a disconnected slot for 15 seconds while the page attempts to reconnect. Leaving the match ends the room. Use Ranked profile to save or restore a private key. Anyone with this key controls the ranked profile. Share only the room invite. There is no email recovery or dedicated anti-cheat service. Cosmetic progression and daily rewards live on the device.

Run `node online-tests.mjs` for isolated 8-player, 4-player and ranked protocol checks. With the default server running, run `node net6.mjs` to compare two browser clients. Regenerate the pickups and equip curves with `blender -b --python-exit-code 1 -P art/mayhem.py`.

The Cloudflare deployment uses worker7.mjs and one Durable Object with SQLite for ranked results. Active matches are in memory and can end during deployments. Use Wrangler dev after building for local worker testing. Run net7.mjs, room7.mjs, review7.mjs and offline7.mjs with URL set to the server origin for browser, protocol and offline checks. The connection tests create private rooms.

After generating the base models, run Blender in background mode with art/atelier.py to export rigged trim for all five fighters. Run art/expressions.py with Blender to regenerate the eleven face clips per fighter. Rebuild the client after asset changes.
