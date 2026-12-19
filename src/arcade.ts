export const stages = [
  "Sky Temple",
  "Fury Factory",
  "Magma Core",
  "Ice Kingdom",
  "Storm Citadel",
];
export const worlds = ["celestial", "forge", "inferno", "crystal", "thunder"];
export const route = [0, 1, 3, 2, 4];
export function bracket(hero: number) {
  const rest = [0, 1, 2, 3, 4].filter((i) => i !== hero);
  return [...rest, hero === 1 ? 0 : 1];
}
export function progress(hero: number) {
  const key = "arcade-v1-" + hero;
  let round = 0,
    best = [0, 0, 0, 0, 0],
    unlocked = false,
    skin = false;
  try {
    const data = JSON.parse(localStorage.getItem(key) || "{}");
    if (Number.isInteger(data.round) && data.round >= 0 && data.round < 5)
      round = data.round;
    if (
      Array.isArray(data.best) &&
      data.best.length === 5 &&
      data.best.every((v: number) => Number.isInteger(v) && v >= 0 && v <= 3)
    )
      best = data.best;
    unlocked = data.unlocked === true;
    skin = unlocked && data.skin === true;
  } catch {}
  return {
    round,
    best,
    unlocked,
    skin,
    save() {
      try {
        localStorage.setItem(key, JSON.stringify(this));
        return true;
      } catch {
        return false;
      }
    },
    win(stars: number) {
      this.best[this.round] = Math.max(this.best[this.round], stars);
      this.round = (this.round + 1) % 5;
      if (!this.round) this.unlocked = true;
      return this.save();
    },
  };
}
