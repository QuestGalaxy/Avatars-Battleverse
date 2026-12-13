import { spawn } from "node:child_process";
import fs from "node:fs";
fs.mkdirSync("proof", { recursive: true });
const log = fs.openSync("proof/server.log", "w");
const child = spawn(process.execPath, [process.cwd() + "/serve.mjs"], {
  detached: true,
  stdio: ["ignore", log, log],
});
fs.writeFileSync("proof/server.pid", String(child.pid));
child.unref();
