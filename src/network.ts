import { division } from "./league";
import { Brawl, type Settings } from "./brawl";
export const battleOrigin =
  location.origin === "https://play.avatarsai.net"
    ? "https://questgalaxy-battleverse.kazimakgul.workers.dev"
    : location.origin;
import { section } from "./neon";
export class Network {
  token = "";
  standings = "";
  constructor() {
    let token =
      crypto.randomUUID?.() ??
      Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) =>
        x.toString(16).padStart(2, "0"),
      ).join("");
    try {
      token = localStorage.battleKey || token;
      localStorage.battleKey = token;
    } catch {}

    this.token = token;
    const file = document.getElementById("keyFile") as HTMLInputElement;
    document.getElementById("backup")!.onclick = () => {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(
        new Blob([this.token], { type: "text/plain" }),
      );
      link.download = "battleverse-private-key.txt";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    };
    document.getElementById("restore")!.onclick = () => file.click();
    file.onchange = async () => {
      const chosen = file.files?.[0];
      file.value = "";
      if (!chosen) return;
      const value = chosen.size < 100 ? (await chosen.text()).trim() : "";
      if (
        !/^(?:[a-f0-9]{32}|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/.test(
          value,
        )
      )
        return alert("Invalid private key");
      if (
        !confirm(
          "Switch ranked profiles and leave any open room? Save your current key first.",
        )
      )
        return;
      try {
        localStorage.battleKey = value;
      } catch {
        return alert("Unable to save on this device");
      }
      this.cancel();
      this.token = value;
      document.getElementById("pilot")!.textContent = "Profile restored";
      document.getElementById("networkStatus")!.textContent =
        "Ready to connect";
    };
  }
  socket?: WebSocket;
  slot = 0;
  tick = 0;
  pending?: Settings;
  battle?: Brawl;
  last = "";
  cancel() {
    const socket = this.socket;
    this.socket = undefined;
    if (socket?.readyState === 1)
      socket.send(JSON.stringify({ type: "leave" }));
    socket?.close();
    document.getElementById("shareRoom")!.hidden = true;
    this.pending = undefined;
    this.battle = undefined;
    this.last = "";
    this.tick = 0;
  }
  send(data: object) {
    if (this.socket?.readyState === 1) this.socket.send(JSON.stringify(data));
  }
  input(x: number, y: number, action = "") {
    if (!this.battle || this.battle.winner !== null) return;
    const key = x.toFixed(2) + "," + y.toFixed(2);
    if (!action && this.last === key) return;
    this.last = key;
    this.send({ type: "input", tick: this.tick, x, y, action });
  }
  open(
    request: object,
    status: (msg: string) => void,
    start: () => void,
    leave: () => void,
  ) {
    this.cancel();
    const token = this.token;
    let session = "",
      until = 0,
      ended = false;
    const dial = (retry = false) => {
      const socket = (this.socket = new WebSocket(
        battleOrigin.replace(/^http/, "ws") + "/battle",
      ));
      socket.onopen = () => {
        if (this.socket === socket)
          this.send(
            retry
              ? { type: "join", token, resume: session }
              : { ...request, token },
          );
      };
      let reason = "Connection closed";
      socket.onclose = (e) => {
        if (this.socket !== socket) return;
        const playing = this.battle?.winner === null;
        if (playing && session && !ended) {
          if (!until) {
            until = Date.now() + 12500;
            status("Reconnecting…");
          }
          if (Date.now() < until) {
            setTimeout(() => {
              if (this.socket === socket) dial(true);
            }, 600);
            return;
          }
        }
        this.cancel();
        if (playing) leave();
        status(e.reason || reason);
      };
      socket.onmessage = (e) => {
        if (this.socket !== socket) return;
        const msg = JSON.parse(e.data);
        if (msg.type === "identity") {
          const rank = division(msg.rating);
          this.standings =
            msg.change === undefined
              ? ""
              : rank.name +
                " " +
                msg.rating +
                " (" +
                (msg.change > 0 ? "+" : "") +
                msg.change +
                ")";
          if (this.standings && this.battle?.winner != null)
            document.getElementById("rankChange")!.textContent = this.standings;
          document.getElementById("pilot")!.textContent =
            msg.name +
            " · " +
            rank.name +
            " " +
            msg.rating +
            (rank.remaining ? " · " + rank.remaining + " to " + rank.next : "");
        }
        if (msg.type === "resumed") {
          until = 0;
          this.last = "";
          status("Back in battle");
        }
        if (msg.type === "room") {
          session = msg.session;
          const share = document.getElementById("shareRoom")!;
          if (msg.code !== "Ranked") {
            share.hidden = false;
            share.textContent = "Copy invite";
            share.onclick = async () => {
              const url = location.origin + "/?room=" + msg.code;
              try {
                await navigator.clipboard.writeText(url);
                share.textContent = "Copied!";
              } catch {
                window.prompt("Copy room link", url);
              }
            };
          }
          status(msg.code + " · " + msg.n + " / " + msg.count);
        }
        if (msg.type === "end") {
          ended = true;
          reason = msg.reason;
          return;
        }
        if (msg.type === "start") {
          this.pending = msg.settings;
          this.slot = msg.slot;
          start();
        }
        const q = this.battle;
        if (msg.type === "state" && q) {
          const firstFight = q.countdown > 0 && !msg.data.countdown;
          const lastFight = q.winner === null && msg.data.winner !== null;
          this.tick = msg.tick;
          Object.assign(q, msg.data);
          if (q.stage?.plan)
            q.stage.updateDistrict(
              q.elapsed,
              q.scenery.broken > 0,
              [],
              q.scenery,
            );
          for (const [i, f] of q.fighters.entries()) {
            const { target, ...state } = msg.frames[i];
            if (state.percent > f.percent) f.sound("hit");
            if (state.lives < f.lives) f.sound("ko");
            Object.assign(f, state);
            if (q.stage?.plan)
              f.surfaces = f.terrain = section(
                q.stage.center,
                9.21 * q.width,
                q.stage.plan,
                f.z,
              );
            f.rival = q.fighters[target];
          }
          if (firstFight) q.player.sound("fight");
          if (q.winner !== null) {
            q.winner = q.top < 0 ? 0 : q.side(this.slot) === q.top ? 1 : -1;
            if (lastFight && q.winner)
              q.player.sound(q.winner > 0 ? "win" : "lose");
            q.finish = 0.5;
          }
        }
      };
    };
    dial();
  }
}
