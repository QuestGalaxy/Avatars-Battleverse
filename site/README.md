# AvatarsAI home page

From the game repository root, use Node 24 and the existing npm dependencies.

- `npm run site:build` writes a standalone static site to `site/dist/`. Serve it at the origin root so the shared PlayCanvas loader can request GLBs. The separate game build remains in `dist/`.
- `npm run site:preview` starts the site on port 5376. Use `npm run site:preview -- --host 0.0.0.0` for a trusted local network.
- `npm run site:test` runs Chromium against that preview and saves screenshots in `proof/site/`. Set URL to override the preview address.

The production site at https://avatarsai.net links to https://play.avatarsai.net. Keep the original About, Privacy, Terms and whitepaper URLs available.

## Media

Prebuilt media files are included. Optional re-rendering uses local capture archives under the ignored proof directory. Keep the original files for this workflow.

1. Start the game with `npm run dev -- --host 127.0.0.1 --port 5377`.
2. Run `node site/capture.mjs` to export five 80-frame Ultimate sequences from the game renderer. These use the audio from proof/seven/0.mp4 through 4.mp4.
3. Run `node site/films.mjs` for the trailer, synthesized score, opening, arena previews and cinematic files. The match inputs are proof/v50/Battle.mp4 and proof/worlds/clip1.mp4 through clip4.mp4.
4. Rebuild the site and check the screenshots and video playback again.

The eight gallery images come from the original AvatarsAI homepage. Gallery positions are artwork indexes, not token IDs.
