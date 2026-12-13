import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { WebSocket } from "ws";
const url = new URL(process.env.URL);
const timeout = setTimeout(() => process.exit(1), 45000);
try {
  async function match(n, ranked) {
    let code,
      ended = false,
      rewinds = 0,
      playing = 0;
    const sockets = [];
    for (let i = 0; i < n; i++) {
      const s = new WebSocket(url.origin.replace(/^http/, "ws") + "/battle", {
        origin: url.origin,
      });
      sockets.push(s);
      const send = (o) => s.send(JSON.stringify(o));
      s.on("message", (raw) => {
        const m = JSON.parse(raw);
        if (m.type === "room") code = m.code;
        if (m.type === "start") {
          assert.equal(m.slot, i);
          playing++;
          send({ type: "ready" });
        }
        if (m.type === "state") {
          rewinds = Math.max(rewinds, m.rewinds);
          assert.equal(m.frames.length, n);
          if (i === 0 && !m.data.countdown && m.data.winner === null)
            send({ type: "input", x: -1, y: 0, tick: m.tick - 6 });
          if (m.data.winner !== null) ended = true;
        }
      });
      await once(s, "open");
      send({
        type: ranked ? "rank" : i ? "join" : "create",
        code,
        teams: true,
        count: n,
        token: randomUUID(),
      });
      await once(s, "message");
    }
    while (!(ranked ? ended : rewinds > 1))
      await new Promise((r) => setTimeout(r, 80));
    assert.equal(playing, n);
    assert.ok(rewinds > 0);
    sockets[0].send(JSON.stringify({ type: "leave" }));
    await once(sockets[0], "close");
    console.log({ n, ranked, rewinds, ended });
  }
  await match(8, false);
  await match(4, false);
} finally {
  clearTimeout(timeout);
}
