import fs from "node:fs";
import { createHash } from "node:crypto";
// Old stages are retained in public for archived builds only.
for (const old of ["tokyo.glb", "inferno.glb", "crystal.glb", "tokyo.webp"])
  fs.rmSync("dist/" + old, { force: true });
const names = fs
  .readdirSync("dist", { recursive: true })
  .filter((f) => f !== "sw.js" && fs.statSync("dist/" + f).isFile());
const hash = createHash("sha256");
for (const f of names.sort())
  hash.update(f).update(fs.readFileSync("dist/" + f));
const source = fs.readFileSync("src/worker.js", "utf8");
fs.writeFileSync(
  "dist/sw.js",
  'const version="battleverse-' +
    hash.update(source).digest("hex").slice(0, 14) +
    '",files=' +
    JSON.stringify(names.map((n) => "/" + n)) +
    ";\n" +
    source,
);
