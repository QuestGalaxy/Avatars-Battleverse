import {
  actions,
  codes,
  keyboardDefaults,
  restoreKeys,
  keyLabel,
  defaultButtons,
  drive,
  vector,
  type Party,
  type Seat,
} from "./party";
import type { Brawl } from "./brawl";
import { setVolume } from "./audio";
import { notify } from "./display";

const get = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const dialog = (id: string) => get<HTMLDialogElement>(id);
const select = (id: string) => get<HTMLSelectElement>(id);
const root = document.documentElement;
const defaults = {
  buttons: [...defaultButtons],
  keys: [...keyboardDefaults],
  volume: 100,
  dead: 18,
  rumble: true,
  quality: 0,
  shake: 1,
  hand: 0,
  scale: 100,
  opacity: 85,
};
export const prefs = structuredClone(defaults);
try {
  Object.assign(prefs, JSON.parse(localStorage.getItem("station-v1") || "{}"));
} catch {}
prefs.keys = restoreKeys(prefs.keys);
function save() {
  try {
    localStorage.setItem("station-v1", JSON.stringify(prefs));
  } catch {}
}
let pads: Gamepad[] = [],
  owner = -1,
  lastPad = -1;
const labels = (id: string) =>
  /dual|sony|playstation|054c/i.test(id)
    ? ["×", "○", "□", "△", "L1", "R1", "L2", "R2"]
    : ["A", "B", "X", "Y", "LB", "RB", "LT", "RT"];

export function padKeys() {
  return labels(pads.find((p) => p.index === lastPad)?.id || "");
}
function scheme(s: string) {
  if (root.dataset.input === s) return;
  root.dataset.input = s;
  if (s === "touch") window.dispatchEvent(new Event("layoutchange"));
  hints();
}
function hints() {
  window.dispatchEvent(new Event("bindingschange"));
  const pad = root.dataset.input === "pad";
  const label = labels(pads.find((p) => p.index === lastPad)?.id || "");
  get("deviceBar").textContent = pad
    ? "D-PAD   Move      " + label[0] + "   Select      " + label[1] + "   Back"
    : "↑ ↓ ← →   Move      Enter   Select      Esc   Back";
  get("bindings").textContent =
    actions
      .map(
        (name, i) =>
          name +
          "  " +
          (pad ? label[prefs.buttons[i]] : keyLabel(prefs.keys[i])),
      )
      .join("    ·    ") +
    (pad ? "" : "    ·    Grab  " + keyLabel(prefs.keys[9]));
}
export function vibrate(device: number, force: number) {
  if (device === -2) device = owner;
  if (!prefs.rumble || device < 0) return;
  const a = pads.find((p) => p.index === device)?.vibrationActuator;
  if (a?.playEffect)
    void a
      .playEffect("dual-rumble", {
        duration: Math.min(160, 50 + force * 50),
        strongMagnitude: Math.min(1, force * 0.48),
        weakMagnitude: 0.25,
      })
      .catch(() => {});
}
export function applyTouch() {
  setVolume(prefs.volume / 100);
  root.dataset.hand = String(prefs.hand);
  root.style.setProperty("--touchScale", String(prefs.scale / 100));
  root.style.setProperty("--touchOpacity", String(prefs.opacity / 100));
  window.dispatchEvent(new Event("layoutchange"));
}
const buttons = (scope: ParentNode) =>
  Array.from(
    scope.querySelectorAll<HTMLElement>('button,input,select,[tabindex="0"]'),
  ).filter(
    (b) =>
      !b.matches(":disabled") &&
      !b.closest("[hidden],[inert]") &&
      b.getClientRects().length,
  );
function navigate(scope: ParentNode, x: number, y: number) {
  const all = buttons(scope),
    a = document.activeElement as HTMLElement;
  if (!all.includes(a)) {
    (
      all.find((b) => b.matches("#arcade,#enter,#resume,#again")) || all[0]
    )?.focus();
    return;
  }
  const center = (b: HTMLElement) => {
    const r = b.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  const [cx, cy] = center(a);
  let best = Infinity,
    target: HTMLElement | undefined;
  for (const b of all) {
    const [u, v] = center(b),
      dx = u - cx,
      dy = v - cy,
      d = dx * x + dy * y,
      cross = Math.abs(dy * x - dx * y);
    if (d < 2) continue;
    const cost = d + cross * 2.7 + (cross * cross) / d;
    if (cost < best) {
      best = cost;
      target = b;
    }
  }
  target?.focus();
}
function top() {
  const open = Array.from(
    document.querySelectorAll<HTMLDialogElement>("dialog[open]"),
  );
  return open.find((d) => d.contains(document.activeElement)) ?? open.at(-1);
}
function back() {
  const d = top();
  if (d) {
    const b = d.querySelector<HTMLElement>(
      '#layoutClose,#stageClose,#exitCup,#matchBack,#scoutClose,#resume,[aria-label="Close"]',
    );
    if (b) b.click();
    else if (d.requestClose) d.requestClose();
    else d.close();
  } else if (!get("selectHero").hidden) get("back").click();
}
function dispatch(code: string, down: boolean) {
  window.dispatchEvent(
    new KeyboardEvent(down ? "keydown" : "keyup", {
      code,
      bubbles: true,
      cancelable: true,
    }),
  );
}
export function station(
  names: string[],
  game: () => Brawl | undefined,
  analog: (x: number, y: number) => void,
  resize: () => void,
  launch: (p: Party, n: number, mode: number) => void,
) {
  const config = dialog("station"),
    join = dialog("join");
  let capture = -1,
    bindPad = false;
  const mappings = () => {
    get("assign").replaceChildren();
    [...actions, "Left", "Right", "Aim up", "Down", "Grab"].forEach(
      (name, i) => {
        const row = document.createElement("div");
        row.textContent = name;
        for (const pad of i < actions.length ? [false, true] : [false]) {
          const b = document.createElement("button");
          b.textContent = pad
            ? labels(pads.find((p) => p.index === lastPad)?.id || "")[
                prefs.buttons[i]
              ]
            : keyLabel(prefs.keys[i]);
          b.onclick = () => {
            capture = i;
            bindPad = pad;
            get("bindNote").textContent = pad
              ? "Press a face button, bumper or trigger"
              : "Press an arrow, letter, number or Space";
          };
          row.append(b);
        }
        get("assign").append(row);
      },
    );
    hints();
  };
  function bind<T>(list: T[], value: T) {
    const other = list.indexOf(value);
    if (other >= 0) list[other] = list[capture];
    list[capture] = value;
    capture = -1;
    save();
    mappings();
    get("bindNote").textContent = "Saved";
  }
  function refresh() {
    for (const key of [
      "volume",
      "quality",
      "shake",
      "hand",
      "dead",
      "scale",
      "opacity",
    ] as const) {
      const el = get<HTMLInputElement>(key);
      el.value = String(prefs[key]);
      el.oninput = () => {
        prefs[key] = Number(el.value);
        save();
        applyTouch();
        if (key === "quality") resize();
      };
    }
    const vibration = get<HTMLInputElement>("rumble");
    vibration.checked = prefs.rumble;
    vibration.onchange = () => {
      prefs.rumble = vibration.checked;
      save();
    };
    mappings();
  }
  get("configure").onclick = () => {
    refresh();
    get("bindNote").textContent = "Select a binding to change it";
    config.showModal();
  };
  get("stationDone").onclick = () => config.close();
  config.onclose = () => {
    capture = -1;
  };
  get("resetKeys").onclick = () => {
    Object.assign(prefs, structuredClone(defaults));
    capture = -1;
    refresh();
    save();
    resize();
    applyTouch();
  };
  scheme(matchMedia("(pointer:coarse)").matches ? "touch" : "keyboard");
  applyTouch();
  addEventListener(
    "pointerdown",
    (e) => scheme(e.pointerType === "mouse" ? "keyboard" : "touch"),
    true,
  );
  const seats: Seat[] = [];
  const team = () => select("partyMode").value === "1";
  function roster() {
    const count = select("partyCount");
    for (const o of count.options)
      o.disabled =
        +o.value < seats.length ||
        (team() && (+o.value < 4 || +o.value % 2 !== 0));
    if (count.selectedOptions[0]?.disabled)
      count.value = Array.from(count.options).find((o) => !o.disabled)!.value;
    get<HTMLButtonElement>("partyStart").disabled = seats.length < 2;
    get<HTMLButtonElement>("addKeys").disabled =
      seats.length === 4 || seats.some((s) => s.device === -1);
    get("partyStatus").textContent =
      seats.length +
      " players   ·   " +
      (+count.value - seats.length) +
      " bots";
    get("seats").innerHTML = Array.from({ length: 4 }, (_, i) => {
      const s = seats[i];
      return s
        ? "<article><strong>P" +
            (i + 1) +
            " · " +
            (s.device < 0 ? "KEYBOARD" : "PAD " + (s.device + 1)) +
            '</strong><img alt="" src="/' +
            names[s.hero] +
            '-face.webp"><button data-cycle="' +
            i +
            '">‹ ' +
            names[s.hero].toUpperCase() +
            " ›</button><small>" +
            (team() ? (i % 2 ? "RED" : "BLUE") : "") +
            "</small></article>"
        : "<article><strong>P" +
            (i + 1) +
            "</strong><span>+</span>Press any button</article>";
    }).join("");
  }
  function cycle(i: number, x: number) {
    seats[i].hero = (seats[i].hero + 5 + x) % 5;
    roster();
  }
  get("seats").onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-cycle]");
    if (b) cycle(Number(b.dataset.cycle), 1);
  };
  function add(device: number) {
    if (seats.length === 4 || seats.some((s) => s.device === device)) return;
    const hero = Number(
      document.querySelector<HTMLInputElement>("[name=hero]:checked")!.value,
    );
    seats.push({ device, hero: (hero + seats.length) % 5 });
    roster();
  }
  get("couch").onclick = () => {
    seats.length = 0;
    select("partyCount").value = document.querySelector<HTMLInputElement>(
      "[name=count]:checked",
    )!.value;
    select("partyMode").value = teamDefault();
    if (root.dataset.input !== "pad" || !pads.length) add(-1);
    else add(pads.find((p) => p.index === lastPad)?.index ?? pads[0].index);
    join.showModal();
  };
  function teamDefault() {
    const value = document.querySelector<HTMLInputElement>(
      "[name=rules]:checked",
    )!.value;
    return Array.from(select("partyMode").options).some(
      (o) => o.value === value,
    )
      ? value
      : "0";
  }
  get("joinBack").onclick = () => join.close();
  get("addKeys").onclick = () => add(-1);
  get("partyMode").onchange = get("partyCount").onchange = roster;
  get("partyStart").onclick = () => {
    if (seats.length < 2) return;
    const ordered = seats.map((s) => ({ ...s }));
    join.close();
    launch(
      {
        seats: ordered,
        cup: select("partyMode").value === "cup",
        points: ordered.map(() => 0),
        round: 1,
      },
      +select("partyCount").value,
      Number(select("partyMode").value) || 0,
    );
  };
  const held = new Set<string>();
  const active = () =>
    get("outcome").hidden &&
    (get("lobby").hidden || !get("journey").hidden) &&
    get("replay").hidden &&
    !get("mainHud").hidden &&
    !top();
  const paused = () => !active();
  function play(
    device: number,
    x: number,
    y: number,
    edges: number[],
    down: (b: number) => boolean,
  ) {
    const q = game(),
      party = q?.settings.party;
    const i = party ? party.seats.findIndex((s) => s.device === device) : 0;
    if (i < 0 || q?.winner != null) return;
    if (q?.countdown) edges = [];
    if (i === 0) {
      if (device >= 0) analog(x, y);
      for (const b of edges) dispatch(codes[b], down(b));
    } else if (q) {
      const f = q.fighters[i];
      if (!f.lives) return;
      if (Math.sign(x) !== Math.sign(f.stick)) f.flick(Math.sign(x));
      q.brains[i].axis = f.stick = x;
      f.vertical = y;
      for (const b of edges) drive(f, b, down(b));
    }
  }
  function key(e: KeyboardEvent) {
    if (e.code === "F1") return;
    if (!e.isTrusted || e.ctrlKey || e.altKey || e.metaKey) return;
    const down = e.type === "keydown";
    const stop = () => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    if (down) {
      if (!game()?.settings.party && root.dataset.input === "pad" && active())
        analog(0, 0);
      scheme("keyboard");
    }
    if (config.open && capture >= 0 && down) {
      stop();
      if (e.code === "Escape") {
        capture = -1;
        get("bindNote").textContent = "Cancelled";
      } else if (
        !bindPad &&
        /^(Space|Key[A-Z]|Digit[0-9]|Arrow(Left|Right|Up|Down))$/.test(e.code)
      )
        bind(prefs.keys, e.code);
      return;
    }
    if (
      e.target instanceof HTMLInputElement &&
      ["text", "number", "search"].includes(e.target.type)
    )
      return;
    if (join.open && down) {
      const i = seats.findIndex((s) => s.device === -1);
      if (e.code === "Space" && i < 0) {
        stop();
        add(-1);
        return;
      }
      if (
        i >= 0 &&
        !(e.target instanceof HTMLSelectElement) &&
        ["ArrowLeft", "ArrowRight"].includes(e.code)
      ) {
        stop();
        cycle(i, e.code === "ArrowLeft" ? -1 : 1);
        return;
      }
    }
    if (paused()) {
      if (
        down &&
        e.code.startsWith("Arrow") &&
        !(e.target instanceof HTMLSelectElement) &&
        !dialog("layout").open &&
        (get("selectHero").hidden ||
          !!top() ||
          ["ArrowUp", "ArrowDown"].includes(e.code))
      ) {
        stop();
        navigate(
          top() ?? document.body,
          Number(e.code === "ArrowRight") - Number(e.code === "ArrowLeft"),
          Number(e.code === "ArrowDown") - Number(e.code === "ArrowUp"),
        );
      }
      if (down && e.code === "Enter" && e.target instanceof HTMLInputElement) {
        stop();
        e.target.click();
        return;
      }
      if (
        down &&
        e.code === "Enter" &&
        document.activeElement === document.body
      ) {
        stop();
        buttons(document.body)
          .find((b) => b.matches("#enter,#arcade,#again"))
          ?.click();
      }
      return;
    }
    const index = prefs.keys.indexOf(e.code),
      q = game(),
      party = q?.settings.party;
    if (index < 0 && !codes.includes(e.code) && !e.code.startsWith("Arrow"))
      return;
    if (party && party.seats[0].device !== -1) {
      stop();
      if (index < 0 || e.repeat) return;
      if (down) held.add(codes[index]);
      else held.delete(codes[index]);
      play(
        -1,
        +held.has("KeyD") - +held.has("KeyA"),
        +held.has("KeyW") - +held.has("KeyS"),
        index < 5 || index === 9 ? [index] : [],
        () => down,
      );
    } else if (
      (index >= 0 && e.code !== codes[index]) ||
      (index < 0 && (codes.includes(e.code) || e.code.startsWith("Arrow")))
    ) {
      stop();
      if (index >= 0 && !e.repeat) dispatch(codes[index], down);
    }
  }
  window.addEventListener("keydown", key, true);
  window.addEventListener("keyup", key, true);
  const previous = new Map<number, boolean[]>();

  const clear = () => {
    held.clear();
    owner = -1;
  };
  window.addEventListener("blur", clear);
  dialog("guide").addEventListener("close", clear);
  dialog("pauseMenu").addEventListener("close", clear);
  dialog("match").addEventListener("close", clear);
  join.addEventListener("close", clear);
  function poll() {
    try {
      pads = Array.from(navigator.getGamepads?.() ?? []).filter(
        (p): p is Gamepad => !!p && p.connected && p.mapping === "standard",
      );
    } catch {
      return;
    }
    const party = game()?.settings.party;
    if (
      !pads.length &&
      !previous.size &&
      !party &&
      !get<HTMLButtonElement>("resume").disabled
    )
      return;
    for (const id of previous.keys())
      if (!pads.some((p) => p.index === id)) {
        previous.delete(id);
        const seat = seats.findIndex((s) => s.device === id);
        if (join.open && seat >= 0) {
          seats.splice(seat, 1);
          roster();
        }
        if (party?.seats.some((s) => s.device === id) || id === owner) {
          analog(0, 0);
          clear();
          if (active()) get(get("journey").hidden ? "pause" : "camp").click();
          notify("Pad " + (id + 1) + " disconnected · reconnect to play");
        }
      }
    const lost = party?.seats.find(
      (s) => s.device >= 0 && !pads.some((p) => p.index === s.device),
    );
    const missing = !!lost;
    const help = get("reconnect");
    if (help.hidden === missing) {
      help.hidden = !missing;
      help.textContent = lost
        ? "Reconnect pad " +
          (lost.device + 1) +
          " or press Start on a spare pad"
        : "";
    }
    if (get<HTMLButtonElement>("resume").disabled !== missing)
      get<HTMLButtonElement>("resume").disabled = missing;
    if (missing && active()) get("pause").click();
    for (const pad of pads) {
      const id = pad.index,
        old = previous.get(id) ?? [],
        now = pad.buttons.map((b) => b.pressed);
      const [x, y] = vector(
        pad.axes[0] || 0,
        -pad.axes[1] || 0,
        prefs.dead / 100,
      );
      now[12] ||= y > 0.55;
      now[13] ||= y < -0.55;
      now[14] ||= x < -0.55;
      now[15] ||= x > 0.55;
      const press = (i: number) => now[i] && !old[i];
      previous.set(id, now);
      const any = now.some((_, i) => press(i));
      if (any || Math.abs(x) + Math.abs(y) > 0.2) {
        if (lastPad !== id) {
          const oldLabel = padKeys()[0];
          lastPad = id;
          if (oldLabel !== padKeys()[0]) hints();
        }
        scheme("pad");
      }
      if (lost && press(9) && !party?.seats.some((s) => s.device === id)) {
        lost.device = id;
        continue;
      }
      if (config.open && capture >= 0 && bindPad) {
        if (press(9)) {
          capture = -1;
          get("bindNote").textContent = "Cancelled";
          continue;
        }
        const b = now.findIndex((_, i) => i < 8 && press(i));
        if (b >= 0) bind(prefs.buttons, b);
        continue;
      }
      if (press(8) && !join.open && !config.open) {
        window.dispatchEvent(new Event("movesguide"));
        continue;
      }
      if (join.open) {
        const i = seats.findIndex((s) => s.device === id);
        if (i >= 0 && press(8)) {
          seats.splice(i, 1);
          roster();
          continue;
        }
        if (i < 0 && any) {
          add(id);
          continue;
        }
        if (
          i >= 0 &&
          (!(document.activeElement instanceof HTMLSelectElement) ||
            id !== seats[0]?.device) &&
          (press(14) || press(15))
        ) {
          cycle(i, press(15) ? 1 : -1);
          continue;
        }
        if (press(9)) {
          get("partyStart").click();
          continue;
        }
      }
      if (paused()) {
        if (!any) continue;
        const d = top(),
          a = document.activeElement as HTMLElement;
        const menu =
          d ??
          (!get("journey").hidden
            ? get("journey")
            : !get("outcome").hidden
              ? get("outcome")
              : !get("lobby").hidden
                ? get("lobby")
                : document.body);
        if (!d && press(0) && !get("replay").hidden) {
          get("replay").click();
          continue;
        }
        if (press(1)) {
          back();
          continue;
        }
        if (press(4) || press(5)) {
          const list = buttons(menu);
          if (list.length)
            list[
              (list.indexOf(a) + list.length + (press(5) ? 1 : -1)) %
                list.length
            ].focus();
          continue;
        }
        if (!d && !get("selectHero").hidden && press(9)) {
          get("ready").click();
          continue;
        }
        if (d?.id === "match" && press(9) && !get("matchForm").hidden) {
          get("launch").click();
          continue;
        }
        if (d?.id === "match" && press(3) && !get("matchForm").hidden) {
          get("couch").click();
          continue;
        }
        if (press(9) && d?.id === "pauseMenu") {
          get("resume").click();
          continue;
        }
        const dx = Number(press(15)) - Number(press(14)),
          dy = Number(press(13)) - Number(press(12));
        if (dx && a instanceof HTMLSelectElement) {
          let i = a.selectedIndex + dx;
          while (a.options[i]?.disabled) i += dx;
          if (a.options[i]) {
            a.selectedIndex = i;
            a.dispatchEvent(new Event("change", { bubbles: true }));
            a.dispatchEvent(new Event("input", { bubbles: true }));
          }
        } else if (dx || dy) navigate(menu, dx, dy);
        else if (press(0) || press(9)) {
          const all = buttons(menu);
          const b = all.includes(a)
            ? a
            : (all.find((b) => b.matches("#arcade,#enter,#resume,#again")) ??
              all[0]);
          b?.click();
        }
        continue;
      }
      if (party && !party.seats.some((s) => s.device === id)) continue;
      if (press(9)) {
        dispatch("Escape", true);
        continue;
      }
      if (!party) {
        if (owner < 0 && (any || x || y)) {
          owner = id;
          hints();
        }
        if (
          owner !== id ||
          (root.dataset.input !== "pad" && !old.some(Boolean))
        )
          continue;
      }
      const edges = prefs.buttons.flatMap((b, i) =>
        !!now[b] !== !!old[b] ? [i] : [],
      );
      const digital = (b: number) => Number(pad.buttons[b]?.pressed || false);
      play(
        id,
        digital(15) - digital(14) || x,
        digital(12) - digital(13) || y,
        edges,
        (i) => !!now[prefs.buttons[i]],
      );
    }
  }
  return poll;
}
