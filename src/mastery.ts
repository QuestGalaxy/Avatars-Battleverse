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
    profile.daily = 0;
  }
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(profile));
  } catch {}
}
const level = () => 1 + Math.floor(profile.xp / 200);
export const career = profile;
export function reward(q: Brawl) {
  today();
  const win = Number(q.winner === 1),
    kos = Math.max(0, q.kos[q.local]);
  const before = level();
  const points = 40 + win * 40 + kos * 12 + (++profile.daily === 3 ? 150 : 0);
  profile.xp += points;
  profile.games++;
  profile.wins += win;
  profile.kos += kos;
  profile.heroes[q.player.hero] += points;
  save();
  return (
    "+" + points + " XP · " + (level() > before ? "LEVEL UP " : "LV ") + level()
  );
}
export function collection(dialog: HTMLDialogElement, names: string[]) {
  today();
  const p = profile;
  const rewards = [
    ["skin", "Classic", "Aurora", "Eclipse"],
    ["finish", "Gold", "Ice", "Nova"],
    ["pose", "Salute", "Rival", "Champion"],
  ] as const;
  dialog.innerHTML =
    '<button type="button" aria-label="Close">×</button><h2>MASTERY · LV ' +
    level() +
    "</h2><p>" +
    p.games +
    " matches · " +
    p.wins +
    " wins · " +
    p.kos +
    ' KOs</p><progress max="200" value="' +
    (p.xp % 200) +
    '"></progress> ' +
    (p.xp % 200) +
    " / 200 XP<p>Daily · Play 3 battles · " +
    Math.min(3, p.daily) +
    "/3 · " +
    (p.daily >= 3 ? "150 XP earned" : "+150 XP") +
    "</p><div>" +
    names
      .map(
        (n, i) =>
          '<strong><img src="/' +
          n +
          '-face.webp" alt="' +
          n +
          '">LV ' +
          (1 + Math.floor(p.heroes[i] / 120)) +
          "</strong>",
      )
      .join("") +
    "</div><p>" +
    [
      [p.wins, "First win"],
      [p.kos >= 10, "10 KOs"],
      [p.heroes.every((x) => x > 0), "Full roster"],
    ]
      .map(([v, t]) => (v ? "★ " : "☆ ") + t)
      .join(" · ") +
    "</p>";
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
