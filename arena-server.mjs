import { districts, firstDistrict, isDistrict } from "./src/worlds.ts";
import { ratingChange } from "./src/league.ts";
import { randomBytes, createHash } from "node:crypto";
import { Brawl } from "./src/brawl.ts";
export function createArena(players, persist) {
  const rooms = new Map();
  const send = (s, m) => {
    if (s.readyState === 1) {
      try {
        s.send(JSON.stringify(m));
      } catch {
        s.close();
      }
    }
  };
  const broadcast = (r, m) => r.sockets.forEach((s) => send(s, m));
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  // Inputs are stamped against the last observed server tick. Re-simulate at most 100 ms.
  function save(r) {
    const q = r.q;
    const state = [q, ...q.fighters].map((o) => [
      o,
      Object.fromEntries(
        Object.entries(o).map(([k, v]) => [
          k,
          Array.isArray(v)
            ? k === "cargo"
              ? v.map((box) => ({ ...box }))
              : v.slice()
            : v instanceof Map
              ? new Map(v)
              : k === "field" && v
                ? { ...v }
                : v,
        ]),
      ),
    ]);
    return () => {
      for (const [o, data] of state) Object.assign(o, data);
    };
  }
  function step(r) {
    const q = r.q;
    const restore = save(r),
      axes = r.axes.slice(),
      time = q.stage.time;
    r.history.set(r.tick, () => {
      restore();
      r.axes = axes;
      q.stage.time = time;
      if (q.stage.plan)
        q.stage.updateDistrict(q.elapsed, q.scenery.broken > 0, [], q.scenery);
    });
    for (const { i, x, y, action } of r.inputs.get(r.tick) || []) {
      const f = q.fighters[i];
      if (!f.lives || q.countdown) continue;
      f.stick = x;
      f.vertical = y;
      if (Math.sign(x) !== Math.sign(r.axes[i])) f.flick(x);
      r.axes[i] = x;
      switch (action) {
        case "jump":
          f.jumpDown();
          break;
        case "-jump":
          f.jumpUp();
          break;
        case "grab":
          f.grab();
          break;
        case "taunt":
          if (f.free && f.ground && f.punch < 0 && !f.guard) {
            f.perform("tauntLoop", 1);
            f.lock = 0.36;
          }
          break;
        case "guard":
          f.defend(x);
          break;
        case "-guard":
          f.release();
          break;
        case "strike":
          f.press();
          break;
        case "-strike":
          f.unpress();
          break;
        case "special":
          if (Math.max(Math.abs(x), Math.abs(y)) > 0.37) {
            f.chargeHeld = f.hero === 4;
            f.branch(x, y);
          } else if (!f.cd) f.special();
          break;
        case "-special":
          f.chargeHeld = false;
      }
    }
    q.brains.forEach((b, i) => (b.axis = r.axes[i]));
    q.tick(r.axes[0]);
    r.tick++;
    r.inputs.delete(r.tick - 14);
    r.history.delete(r.tick - 14);
  }
  function sync(r) {
    const q = r.q;
    const frames = q.fighters.map((f, i) => {
      const out = {
        target: q.fighters.indexOf(f.rival),
        field: f.field || null,
      };
      const last = r.last[i];
      for (const k of r.fields) {
        const value = f[k];
        if (last[k] !== value) {
          last[k] = value;
          out[k] = value;
        }
      }
      return out;
    });
    broadcast(r, {
      type: "state",
      tick: r.tick,
      frames,
      rewinds: r.rewinds,
      data: {
        time: q.time,
        elapsed: q.elapsed,
        countdown: q.countdown,
        scenery: q.cargo.length ? q.scenery : undefined,
        cargo: q.cargo.length ? q.cargo : undefined,
        kos: q.kos,
        serial: q.serial,
        killer: q.killer,
        knockout: q.knockout,
        highlight: q.highlight,
        dealt: q.dealt,
        falls: q.falls,
        ko: q.ko,
        koX: q.koX,
        koY: q.koY,
        koZ: q.koZ,
        event: q.event,
        banner: q.banner,
        winner: q.winner,
        top: q.top,
      },
    });
  }
  function closeRoom(r, reason) {
    if (!rooms.delete(r.code)) return;
    clearInterval(r.timer);
    clearTimeout(r.expiry);

    for (const s of r.sockets) {
      clearTimeout(s.grace);
      s.room = null;
      send(s, { type: "end", reason });
      s.close();
    }
  }
  function run(r) {
    r.q = new Brawl(r.settings);
    r.axes = r.sockets.map(() => 0);
    r.fields = Object.keys(r.q.player).filter((k) =>
      ["string", "number", "boolean"].includes(typeof r.q.player[k]),
    );
    r.last = r.sockets.map(() => ({}));
    r.inputs = new Map();
    r.history = new Map();
    r.tick = r.rewinds = 0;
    const start = performance.now();
    r.timer = setInterval(() => {
      if (r.dirty !== undefined) {
        const at = r.dirty;
        r.dirty = undefined;
        const undo = r.history.get(at);
        if (undo) {
          undo();
          r.tick = at;
          r.rewinds++;
        }
      }
      const goal = Math.min(
        r.tick + 24,
        Math.floor((performance.now() - start) * 0.12),
      );
      while (r.tick < goal && r.q.winner === null) step(r);
      sync(r);
      if (r.q.winner !== null) {
        if (r.ranked && r.q.top >= 0) {
          const score = (i) => players.get(r.sockets[i].id)?.rating ?? 1000;
          const delta = ratingChange(score(r.q.top), score(1 - r.q.top));
          for (const [i, s] of r.sockets.entries()) {
            const player = players.get(s.id) || {
              name: "Pilot-" + s.id.slice(0, 6),
              rating: 1000,
            };
            const change = i === r.q.top ? delta : -delta;
            player.rating += change;
            send(s, { type: "identity", ...player, change });
            players.set(s.id, player);
          }
          persist(r.sockets.map((s) => [s.id, players.get(s.id)]));
        }
        closeRoom(r, "complete");
      }
    }, 1000 / 30);
  }
  return function connect(s, req) {
    if (
      req.headers.origin &&
      !["https://" + req.headers.host, "http://" + req.headers.host].includes(
        req.headers.origin,
      )
    )
      return s.close();
    let messages = 0,
      last = Date.now();
    s.on("message", (raw) => {
      if (Date.now() - last > 1000) {
        last = Date.now();
        messages = 0;
      }
      if (raw.length > 1024 || ++messages > 120) return s.close();
      let m;
      try {
        m = JSON.parse(raw);
      } catch {
        return;
      }
      if (!m || typeof m !== "object") return;
      let r = s.room;
      if (!r) {
        if (!["create", "join", "rank"].includes(m.type) || rooms.size > 100)
          return s.close();
        if (typeof m.token !== "string" || !/^[0-9a-f-]{32,48}$/.test(m.token))
          return s.close();
        s.id = createHash("sha256").update(m.token).digest("hex");
        const identity = players.get(s.id) || {
          name: "Pilot-" + s.id.slice(0, 6),
          rating: 1000,
        };

        if (m.resume) {
          const game = rooms.get(m.resume);
          const prev = game?.sockets.find((p) => p.id === s.id && p.grace);
          if (!prev || !game.q) return s.close(4002, "Match unavailable");
          clearTimeout(prev.grace);
          prev.room = null;
          s.room = game;
          s.slot = prev.slot;
          s.ready = true;
          game.sockets[s.slot] = s;
          game.last = game.sockets.map(() => ({}));
          send(s, { type: "resumed", slot: s.slot, settings: game.settings });
          sync(game);
          return;
        }
        const ranked = m.type === "rank";
        if (ranked)
          r = [...rooms.values()].find(
            (x) =>
              x.ranked && x.sockets.length === 1 && x.sockets[0].id !== s.id,
          );
        if (m.type === "join") {
          r = rooms.get(m.code);
          if (
            !r ||
            r.ranked ||
            r.sockets.some((p) => p.id === s.id) ||
            r.sockets.length >= r.settings.count
          )
            return s.close(4001, "Room not available");
        } else if (!r) {
          const count = ranked ? 2 : m.count;
          if (!Number.isInteger(count) || count < 2 || count > 8)
            return s.close();
          const code = randomBytes(4).toString("hex").toUpperCase();
          r = {
            code,
            ranked,
            sockets: [],
            settings: {
              count,
              hero: ranked ? 0 : clamp(m.hero | 0, 0, 4),
              arena: ranked
                ? 0
                : clamp(m.arena | 0, 0, firstDistrict + districts.length - 1),
              mode: !ranked && m.teams && count % 2 === 0 && count >= 4 ? 1 : 0,
              size: ranked ? 1 : clamp(m.size ?? 2, 0, 3) | 0,
              level: 1,
              props: !ranked && m.props === true,
              live: !ranked && isDistrict(m.arena) && m.live === true,
              humans: count,
            },
          };
          rooms.set(code, r);
          r.expiry = setTimeout(() => closeRoom(r, "Room expired"), 300000);
        }
        s.room = r;
        s.slot = r.sockets.length;
        const picks = (r.settings.picks ??= []);
        picks.push(clamp(m.hero | 0, 0, 4));
        r.settings.hero = picks[0];
        r.sockets.push(s);
        broadcast(r, {
          type: "room",
          code: ranked ? "Ranked" : r.code,
          session: r.code,
          n: r.sockets.length,
          count: r.settings.count,
        });
        send(s, { type: "identity", ...identity });
        if (r.sockets.length === r.settings.count)
          r.sockets.forEach((p, slot) =>
            send(p, { type: "start", settings: r.settings, slot }),
          );
        return;
      }
      if (m.type === "leave") {
        closeRoom(r, "Player left");
        return;
      }
      if (m.type === "ready" && !r.q && r.sockets.length === r.settings.count) {
        s.ready = true;
        if (r.sockets.every((p) => p.ready)) run(r);
      }
      if (
        m.type === "input" &&
        r.q &&
        Number.isFinite(m.x) &&
        Number.isFinite(m.y) &&
        Number.isInteger(m.tick)
      ) {
        const tick = clamp(m.tick, Math.max(0, r.tick - 12), r.tick);
        if (!r.inputs.has(tick)) r.inputs.set(tick, []);
        r.inputs.get(tick).push({
          i: s.slot,
          x: clamp(m.x, -1, 1),
          y: clamp(m.y, -1, 1),
          action: m.action,
        });
        if (tick < r.tick) r.dirty = Math.min(r.dirty ?? r.tick, tick);
      }
    });
    s.on("error", () => s.close());
    s.on("close", () => {
      const game = s.room;
      if (!game) return;
      if (!game.q) return closeRoom(game, "Player disconnected");
      game.axes[s.slot] = 0;
      game.dirty = undefined;
      game.history.clear();
      const f = game.q.fighters[s.slot];
      f.vertical = f.stick = 0;
      f.release();
      f.unpress(false);
      f.jumpUp();
      f.chargeHeld = false;
      s.grace = setTimeout(() => closeRoom(game, "Player disconnected"), 15000);
    });
  };
}
