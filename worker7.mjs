import { DurableObject } from "cloudflare:workers";
import { createArena } from "./arena-server.mjs";
const playOrigin = "https://play.avatarsai.net";
export class Arena extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    const sql = ctx.storage.sql;
    sql.exec(
      "CREATE TABLE IF NOT EXISTS pilots(id TEXT PRIMARY KEY,name TEXT,rating INTEGER)",
    );
    this.players = new Map(
      [...sql.exec("SELECT * FROM pilots")].map(({ id, name, rating }) => [
        id,
        { name, rating },
      ]),
    );
    this.connect = createArena(this.players, (entries) =>
      ctx.storage.transactionSync(() => {
        for (const [id, p] of entries)
          sql.exec(
            "INSERT OR REPLACE INTO pilots VALUES (?,?,?)",
            id,
            p.name,
            p.rating,
          );
      }),
    );
  }
  fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === "/ladder")
      return Response.json(
        [...this.players.values()]
          .sort((a, b) => b.rating - a.rating)
          .slice(0, 20),
        {
          headers: {
            "Cache-Control": "no-store",
            "Access-Control-Allow-Origin": playOrigin,
          },
        },
      );
    if (
      request.headers.get("Upgrade") !== "websocket" ||
      ![url.origin, playOrigin].includes(request.headers.get("Origin"))
    )
      return new Response("Battle sockets only", { status: 403 });
    const pair = new WebSocketPair(),
      server = pair[1];
    server.accept();
    const socket = {
      get readyState() {
        return server.readyState;
      },
      send: (msg) => server.send(msg),
      close: (code = 1000, msg = "") => {
        if (server.readyState === 1) server.close(code, msg);
      },
      on: (key, fn) => server.addEventListener(key, (e) => fn(e.data)),
    };
    this.connect(socket, { headers: { origin: url.origin, host: url.host } });
    return new Response(null, { status: 101, webSocket: pair[0] });
  }
}
export default {
  fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (path === "/battle" || path === "/ladder")
      return env.ARENA.getByName("global").fetch(req);
    return env.ASSETS.fetch(req);
  },
};
