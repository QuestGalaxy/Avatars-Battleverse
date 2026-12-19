# Street Kit

Open `art/streetkit.blend` in Blender 5.3. All 28 objects are marked as assets.
Append individual objects or add the directory as a Blender Asset Library.
The two arcade colourways share a footprint. A deck is 6 × 6 units with its
walkable face at zero and a depth of 3 units. Trusses are centred. Street
props have ground origins and face Blender −Y (game +Z).

The expansion in `worldkit.py` adds interactive props, vehicles and themed
landmarks. The first 13 meshes retain their original packing order for older clients.
Use `node art/horizons.mjs` to regenerate the five new WebP backgrounds.
World names, colour pairs and layout parameters live in `src/worlds.ts`.
Each arena shares a terrain plan with physics, rendering and the server.
Keep the order of the six core surfaces, cover and elevator stable when adding layouts.

## Edit and build

Edit geometry in Edit Mode. Apply rotation and scale, leave the location for
the library layout, and use single Principled BSDF materials with flat base
colours. Positive emission strength marks luminous faces. Cyan #45faff is
recolourable. Each mesh uses local coordinates within ±7.99 units and up to
65,535 packed vertices.

Run from the game root after saving the Blender file.

```sh
blender -b art/streetkit.blend -t 4 -P art/export_streetkit.py
blender -b art/streetkit.blend -t 4 -P art/kit-preview.py
```

Commit the source and both generated files, `src/streetkit.json` and
`public/streetkit.bin`, together. The index records byte offset, vertex count
and index count. Vertices use signed XYZ at 1/4096 unit precision, RGB8
and one emission flag. Indices are unsigned 16-bit, little endian.
The preview is saved in `proof/royale/streetkit.png`.

`art/streetkit.py` regenerates the original library and overwrites the
Blender file. Use it only to rebuild from the procedural definitions.
`node art/night-city.mjs` separately rebuilds the distant skyline.

## Use on another map

Load once alongside stage assets. Batch static props per rigid body.
Yaw is in radians. The last argument replaces cyan trim.

```ts
await prepareStreetKit();
const geometry: Geometry = { positions: [], colors: [], indices: [] };
const put = batchKit(geometry);
put("deck", 0, 3, 0, Math.PI / 4, [1.5, 1, 1.5], 0xff429f);
put("vent", -2, 3, 0);
put("vending", 2, 3, 0, -0.4);
```

Pass the arrays to the stage mesh builder as in `src/rooftop.ts`. A new
map supplies its own collision plan and shader. The fourth colour channel
stores layer + emission. Use layer 0 for normal pieces or 2 for cutaway
architecture. A visual placement alone creates no gameplay collisions.

For interactive cargo, use `cargoAt(x,y,z,"barrel")` or `"freight"` in the
map's spawn list. Retain the Brawl cargo tick and the depth-aware surface
provider. Add damage, range and scale to `throwables` in `src/cargo.ts`
when introducing a new carryable mesh.
