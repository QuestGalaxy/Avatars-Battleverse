import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { WebSocket } from "ws";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
const child = spawn(process.execPath, ["online.mjs"], {
  env: {
    ...process.env,
    PORT: "5119",
    RANK_FILE: mkdtempSync(tmpdir() + "/ranks-") + "/test.json",
  },
});
child.stderr.pipe(process.stderr);
const timeout = setTimeout(() => {
  child.kill();
  process.exit(1);
}, 35000);
try {
  await once(child.stdout, "data");
  async function match(n, ranked) {
    let code,
      ended = false,
      rewinds = 0,
      playing = 0;
    const sockets = [];
    for (let i = 0; i < n; i++) {
      const s = new WebSocket("ws://127.0.0.1:5119/battle");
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
    sockets.forEach((s) => s.close());
    console.log({ n, ranked, rewinds, ended });
  }
  await match(8, false);
  await match(4, false);
  await match(2, true);
  const ladder = await (await fetch("http://127.0.0.1:5119/ladder")).json();
  assert.deepEqual(
    ladder.map((p) => p.rating),
    [1016, 984],
  );
  console.log("Ranked results verified");
} finally {
  clearTimeout(timeout);
  child.kill();
}
