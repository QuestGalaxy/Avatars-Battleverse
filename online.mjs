// Dedicated Battle server. Same-origin WebSocket and static app, Node 24+.
import { createServer } from "node:http";
import {createArena} from "./arena-server.mjs"
import {
  readFileSync,
  writeFileSync,
  existsSync,
  renameSync,
  createReadStream,
  statSync,
} from "node:fs";
import { resolve, extname } from "node:path";
import { WebSocketServer } from "ws";

const root = resolve("dist");
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".webp": "image/webp",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
  ".wav": "audio/wav",
  ".glb": "model/gltf-binary",
};
const file = process.env.RANK_FILE || ".ratings.json";
const players = new Map(
  existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [],
);
const board = () =>
  [...players.values()].sort((a, b) => b.rating - a.rating).slice(0, 20);
const server = createServer((req, res) => {
  const path = req.url.split("?")[0];
  if (path === "/ladder") {
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify(board()));
  }
  const file = resolve(root, "." + (path === "/" ? "/index.html" : path));
  if (
    !file.startsWith(root + "/") ||
    !statSync(file, { throwIfNoEntry: false })?.isFile()
  ) {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader(
    "Content-Type",
    types[extname(file)] || "application/octet-stream",
  );
  createReadStream(file).pipe(res);
});
const wss = new WebSocketServer({ server, path: "/battle", maxPayload: 1024 });
wss.on("connection",createArena(players,()=>{
writeFileSync(file+".tmp",JSON.stringify([...players]))
renameSync(file+".tmp",file)
}))
server.listen(
  Number(process.env.PORT || 5110),
  process.env.HOST || "127.0.0.1",
  () => console.log("Battle server ready"),
);
