import validator from "gltf-validator";
import fs from "node:fs";
for (const name of [
  ...fs
    .readdirSync("public")
    .filter((n) => n.startsWith("story-"))
    .map((n) => n.slice(0, -4)),
  "sanctuary",
  "citadel",
  "magma",
  "frozen",
  "factory",
  "arena",
  "tokyo",
  "inferno",
  "crystal",
  "volt",
  "drone",
  "fury",
  "aero",
  "ion",
  "blaze",
  "podium",
  "nova",
  "rage",
  "heaven",
  "zero",
  "sun",
]) {
  const result = await validator.validateBytes(
    new Uint8Array(fs.readFileSync("public/" + name + ".glb")),
  );
  console.log(
    name,
    result.info.totalTriangleCount,
    result.issues.numErrors,
    result.issues.numWarnings,
    result.issues.messages.slice(0, 2),
  );
  if (result.issues.numErrors) process.exitCode = 1;
}
