import { styles } from "../src/duel.ts";
import { build } from "vite";
import { copyFile, cp } from "node:fs/promises";
import { bank, joints } from "../src/baked.ts";
const dir = "site/dist/";
// Ship only the Blender clips used by the inspector.
const clips = bank.map((hero) =>
  Object.fromEntries(
    ["readyBreath", "taunt", "ultimate"].map((name) => [name, hero[name]]),
  ),
);
await build({
  configFile: false,
  define: {
    __FIGHTER_STYLES__: JSON.stringify(
      styles.map(({ title, color }) => ({ title, color })),
    ),
  },
  publicDir: false,
  plugins: [
    {
      name: "showcase-motion",
      enforce: "pre",
      load(id) {
        if (id.endsWith("/src/baked.ts"))
          return (
            "export const joints=" +
            JSON.stringify(joints) +
            ",bank=" +
            JSON.stringify(clips)
          );
      },
    },
  ],
  build: {
    outDir: dir,
    emptyOutDir: true,
    rollupOptions: {
      input: "site/main.js",
      output: { entryFileNames: "main.js" },
    },
  },
});
for (const file of [
  "index.html",
  "style.css",
  "about.html",
  "privacy.html",
  "terms.html",
  "assets",
  "media",
])
  await cp("site/" + file, dir + file, { recursive: true });
for (const name of ["volt", "fury", "aero", "ion", "blaze", "podium"])
  await copyFile("public/" + name + ".glb", dir + name + ".glb");
await copyFile("public/battleverse-clash.jpg", dir + "battleverse-clash.jpg");
