# Avatars Battleverse

[Play in your browser](https://volt-arena-kappa.vercel.app/)

A 3D platform fighter built with PlayCanvas, TypeScript and Blender. Pick Volt, Fury, Aero, Ion or Blaze and knock opponents off floating arenas. The higher a fighter’s damage percentage, the farther a hit sends them flying.

![Battle setup, home screen and eight fighters in action](docs/battle.jpg)

## Play

Use landscape mode on mobile. **Battle** puts one local player against up to seven bots. Choose a hero, arena, bot skill and whether to enable arena events. Larger matches reuse heroes with alternate skins. There are no online rooms.

| Mode | Goal |
| --- | --- |
| Last Standing | Keep at least one of your two lives while eliminating your rivals. |
| Team Battle | Fight on the blue team in 2v2, 3v3 or 4v4. |
| KO Rush | Score the most knockouts in 60 seconds. Unassisted falls cost one point. |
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
