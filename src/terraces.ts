// X coordinates are fractions of the half-span. Adjacent rows form jump routes.
// The outer lanes are intentionally staggered so a player can drop past a tier.
const routes = [
  // Sanctuary: processional steps and twin balconies around a high altar.
  [
    [-0.77, -0.39, 0, 0.39, 0.77],
    [-0.61, -0.19, 0.19, 0.61],
    [-0.78, -0.39, 0, 0.39, 0.78],
    [-0.55, -0.18, 0.18, 0.55],
    [-0.34, 0, 0.34],
    [0],
  ],
  // Factory: two offset switchbacks with transfer gantries across the middle.
  [
    [-0.78, -0.41, -0.05, 0.33, 0.72],
    [-0.68, -0.24, 0.15, 0.55, 0.84],
    [-0.82, -0.49, -0.06, 0.35, 0.71],
    [-0.63, -0.23, 0.17, 0.54],
    [-0.46, -0.08, 0.34, 0.73],
    [-0.27, 0.15, 0.55],
  ],
  // Magma: two safe rim climbs, linked above the eruption shaft.
  [
    [-0.79, -0.42, 0.42, 0.79],
    [-0.65, -0.21, 0.21, 0.65],
    [-0.81, -0.42, 0, 0.42, 0.81],
    [-0.61, -0.2, 0.2, 0.61],
    [-0.78, -0.38, 0.38, 0.78],
    [-0.55, -0.16, 0.16, 0.55],
  ],
  // Ice: broken shelves and a narrow split summit.
  [
    [-0.8, -0.51, -0.15, 0.22, 0.56, 0.84],
    [-0.68, -0.32, 0.04, 0.38, 0.73],
    [-0.83, -0.51, -0.14, 0.22, 0.57, 0.84],
    [-0.68, -0.31, 0.05, 0.44, 0.75],
    [-0.49, -0.11, 0.26, 0.6],
    [-0.3, 0.12, 0.45],
  ],
  // Citadel: alternating battlements and a central spire.
  [
    [-0.74, -0.36, 0, 0.36, 0.74],
    [-0.84, -0.53, -0.17, 0.17, 0.53, 0.84],
    [-0.68, -0.34, 0, 0.34, 0.68],
    [-0.83, -0.5, -0.16, 0.16, 0.5, 0.83],
    [-0.66, -0.33, 0, 0.33, 0.66],
    [-0.46, 0, 0.46],
  ],
];
export function terraces(id: number, width: number, count: number) {
  const half = 9.21 * width;
  const levels = width >= 4.2 ? 6 : width >= 3 ? 5 : width >= 2 ? 4 : 3;
  const result: number[][] = [];
  for (let k = 0; k < levels; k++) {
    let row = routes[id][k];
    if (half < 25) {
      // Small duels keep central breathing room, including on the narrowest map.
      const pairs = [[-0.65, 0, 0.65], [-0.42, 0.42], [0], [-0.56, 0.56]];
      const compact = [
        pairs,
        [
          [-0.68, -0.04, 0.59],
          [-0.43, 0.36],
          [-0.6, 0.07, 0.67],
          [-0.28, 0.44],
        ],
        [[-0.58, 0.58], [-0.31, 0.31], [0], [-0.4, 0.4]],
        [[-0.73, -0.25, 0.25, 0.73], [-0.53, 0, 0.53], [-0.31, 0.31], [0]],
        [[-0.69, 0, 0.69], [-0.36, 0.36], [-0.64, 0, 0.64], [0]],
      ];
      row = compact[id][k];
    }
    for (let j = 0; j < row.length; j++) {
      const at = row[j],
        distance = Math.min(at - (row[j - 1] ?? -2), (row[j + 1] ?? 2) - at);
      const gap = Math.min(
        half * distance * 0.355,
        half * (0.98 - Math.abs(at)),
      );
      const w = Math.min(
        gap,
        (id === 3 ? 3.65 : 4.45) +
          (j % 2 ? 0.32 : -0.28) +
          (k === 0 ? 0.35 : 0),
      );
      const stagger = [
        0.22 * Math.cos(at * Math.PI),
        at * 0.79,
        (1 - Math.abs(at)) * 0.54,
        j % 2 ? 0.22 : -0.17,
        Math.abs(at) * -0.55,
      ][id];
      const rise = [3.99, 3.83, 4.01, 3.85, 4.04][id] + 0.021 * count;
      result.push([half * at - 0.54 * width, (k + 1) * rise + stagger, w]);
    }
  }
  return result;
}
