import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
import http from "node:http";
import fs from "node:fs";
import { gzipSync } from "node:zlib";
import { execFileSync } from "node:child_process";
import QR from "qrcode";
const exec = (cmd, ...args) =>
  execFileSync(cmd, args, { encoding: "utf8" }).trim();
const device = exec("networksetup", "-listallhardwareports").match(
  /Hardware Port: Wi-Fi\s+Device: (\w+)/,
)?.[1];
if (!device) throw Error("No Wi-Fi interface found");
const host = exec("ipconfig", "getifaddr", device);
const files = new Map();
const types = {
  wav: "audio/wav",
  webmanifest: "application/manifest+json", png: "image/png",
  html: "text/html; charset=utf-8",
  js: "text/javascript",
  css: "text/css",
  glb: "model/gltf-binary",
  webp: "image/webp",
  woff2: "font/woff2",
};
for (const f of fs.readdirSync("dist", { recursive: true })) {
  const type = types[f.split(".").pop()];
  if (!type || fs.lstatSync("dist/" + f).isSymbolicLink()) continue;
  const raw = fs.readFileSync("dist/" + f);
  files.set("/" + f, { type, raw, zip: gzipSync(raw, { level: 6 }) });
}
const server = http.createServer((req, res) => {
  let path = req.url.split("?")[0];
  let entry = files.get(path === "/" ? "/index.html" : path);
  if (!entry || !["GET", "HEAD"].includes(req.method)) {
    res.writeHead(404);
    return res.end();
  }
  const compressed =
    req.headers["accept-encoding"]?.includes("gzip") &&
    entry.zip.length < entry.raw.length;
  let data = compressed ? entry.zip : entry.raw;
  if (compressed) res.setHeader("Content-Encoding", "gzip");
  res.writeHead(200, {
    "Content-Type": entry.type,
    "Content-Length": data.length,
    "Cache-Control": "no-store",
    Vary: "Accept-Encoding",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(data);
});
let port = 4780;
server.on("error", (e) => {
  if (e.code === "EADDRINUSE" && port < 4800) server.listen(++port, host);
  else throw e;
});
server.on("listening", async () => {
  const url = "http://" + host + ":" + port + "/";
  fs.mkdirSync("proof", { recursive: true });
  await QR.toFile("proof/volt-qr.png", url, {
    width: 420,
    errorCorrectionLevel: "H",
  });
  fs.writeFileSync("proof/url.txt", url);
  console.log(url, url + "?inspect=1");
});
server.listen(port, host);
