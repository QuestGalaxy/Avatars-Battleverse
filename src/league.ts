const ranks = ["Bronze", "Silver", "Gold", "Diamond", "Master"];
export function division(rating: number) {
  const tier =
    Number(rating >= 1000) +
    Number(rating >= 1150) +
    Number(rating >= 1350) +
    Number(rating >= 1600);
  return {
    name: ranks[tier],
    next: ranks[tier + 1],
    remaining: Math.max(0, [1000, 1150, 1350, 1600, 0][tier] - rating),
  };
}
export function ratingChange(winner: number, other: number) {
  return Math.max(
    1,
    Math.min(31, Math.round(32 / (1 + 10 ** ((winner - other) / 400)))),
  );
}
