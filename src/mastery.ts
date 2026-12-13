import type { Brawl } from "./brawl";
const key = "battleverse-career-1";
const profile = {
  xp: 0,
  games: 0,
  wins: 0,
  kos: 0,
  heroes: [0, 0, 0, 0, 0],
  date: "",
  daily: 0,
  dailyWins: 0,
  dailyKOs: 0,
  cups: 0,
  best: [0, 0, 0, 0, 0],
  skin: 0,
  finish: 0,
  pose: 0,
};
try {
  const data = JSON.parse(localStorage.getItem(key) || "null");
  if (data && Array.isArray(data.heroes) && data.heroes.length === 5)
    Object.assign(profile, data);
} catch {}
function today() {
  const date = new Date().toDateString();
  if (profile.date !== date) {
    profile.date = date;
    profile.daily = profile.dailyWins = profile.dailyKOs = 0;
  }
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(profile));
  } catch {}
}
const level = () => 1 + Math.floor(profile.xp / 200);
export const career = profile;
const awarded = new WeakMap<Brawl, string>();
export function reward(q: Brawl) {
  if (q.winner === null) return "";
  const receipt = awarded.get(q);
  if (receipt) return receipt;
  today();
  const win = Number(q.winner === 1),
    kos = Math.max(0, q.kos[q.local]);
  const before = level();
  const cup = q.cup && win && !q.nextRound;
  const bonus =
    (++profile.daily === 3 ? 150 : 0) +
    (win && !profile.dailyWins ? 60 : 0) +
    (profile.dailyKOs < 5 && profile.dailyKOs + kos >= 5 ? 90 : 0);
  profile.dailyWins += win;
  profile.dailyKOs += kos;
  if (cup) profile.cups++;
  profile.best[q.player.hero] = Math.max(profile.best[q.player.hero], kos);
  const points = 40 + win * 40 + kos * 12 + bonus + (cup ? 180 : 0);
  profile.xp += points;
  profile.games++;
  profile.wins += win;
  profile.kos += kos;
  profile.heroes[q.player.hero] += points;
  save();
  const result =
    "+" +
    points +
    " XP · " +
    (level() > before ? "LEVEL UP " : "LV ") +
    level() +
    (bonus ? " · DAILY +" + bonus : "");
  awarded.set(q, result);
  return result;
}
export function collection(dialog: HTMLDialogElement, names: string[]) {
  today();
  const p = profile;
  const rewards = [
    ["skin", "Classic", "Aurora", "Eclipse", "Solar"],
    ["finish", "Gold", "Ice", "Nova"],
    ["pose", "Salute", "Rival", "Champion"],
  ] as const;
  dialog.setAttribute("aria-labelledby", "masterTitle");
  const tasks = [
    ["Play 3", p.daily, 3, 150],
    ["Win once", p.dailyWins, 1, 60],
    ["Score 5 KOs", p.dailyKOs, 5, 90],
  ] as const;
  dialog.innerHTML = `<button type="button" aria-label="Close" autofocus>×</button><h2 id="masterTitle">MASTERY · LV ${level()}</h2>
  <div class="xp"><progress aria-label="Level progress" max="200" value="${p.xp % 200}"></progress> ${p.xp % 200} / 200 XP</div>
  <p>${p.games} battles · ${p.wins} wins · ${p.kos} KOs · ${p.cups} cups</p>
  <div class="missions">${tasks.map(([title, value, target, bonus]) => `<div class="${value >= target ? "earned" : ""}">${title}<small>${value >= target ? "✓" : Math.min(value, target) + "/" + target} · +${bonus} XP</small></div>`).join("")}</div>
  <div class="roster">${names.map((name, i) => `<strong><img src="/${name}-face.webp" alt="${name}">${name.toUpperCase()} · ${1 + Math.floor(p.heroes[i] / 120)}<progress aria-label="${name} mastery" max="120" value="${p.heroes[i] % 120}"></progress><small>Best ${p.best[i]} KO</small></strong>`).join("")}</div>
  <p>Daily goals reset at midnight · Solar unlocks at LV 4</p>`;
  for (const [k, ...choices] of rewards) {
    const label = document.createElement("label");
    label.textContent =
      k === "finish" ? "KO effect" : k === "pose" ? "Victory" : "Costume";
    const select = document.createElement("select");
    choices.forEach((n, i) => {
      const opt = new Option(
        n + (level() <= i ? " · Lv " + (i + 1) : ""),
        String(i),
      );
      opt.disabled = level() <= i;
      select.add(opt);
    });
    select.selectedIndex = p[k];
    select.onchange = () => {
      p[k] = select.selectedIndex;
      save();
    };
    label.append(select);
    dialog.append(label);
  }
  dialog.querySelector("button")!.onclick = () => dialog.close();
  dialog.showModal();
}
