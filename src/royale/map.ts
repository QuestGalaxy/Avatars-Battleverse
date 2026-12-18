import { layouts, inside, project } from "./layout.ts";
export type Size = 4 | 8;
export type Point = { x: number; y: number; z: number };
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export type Tile = Point & { id: number; links: Edge[] };
export type Edge = {
  to: Tile;
  kind: "walk" | "jump" | "double" | "drop" | "stairs" | "pad";
  cost: number;
};
export const gravity = 32;
export const flight = (kind: Edge["kind"]) =>
  ({ walk: 0, stairs: 0.55, jump: 0.62, double: 0.86, pad: 1.15, drop: 0.64 })[
    kind
  ];
export class District {
  w: number;
  l: number;
  size: Size;
  layout: (typeof layouts)[Size];
  decks: { y: number; tiles: Tile[] }[] = [];
  tiles: Tile[] = [];
  grid = new Map<number, Tile[]>();
  crates: { tile: Tile; hp: number }[] = [];
  stairs: Tile[] = [];
  pads: Tile[] = [];
  spawns: Tile[];
  sites: Tile[];
  constructor(size: Size) {
    this.size = size;
    const big = size === 8;
    const art = (this.layout = layouts[size]);
    this.w = Math.floor(art.width / 2 / art.scale);
    this.l = big ? 29 : 24;
    this.decks = art.roofs.map((d) => ({ y: d.y, tiles: [] }));
    for (let x = -this.w; x <= this.w; x++)
      for (let z = -this.l; z <= this.l; z++) {
        const u = art.width / 2 + x * art.scale;
        const v = (y: number) => art.origin + project(z, y) * art.scale;
        const stack: Tile[] = [];
        const add = (y: number) => {
          const t = { x, y, z, id: this.tiles.length, links: [] };
          stack.push(t);
          this.tiles.push(t);
          return t;
        };
        const roofs = art.roofs.filter((d) => inside(u, v(d.y), d.hull));
        if (!roofs.some((d) => d.y < 12) && inside(u, v(0), art.floor)) add(0);
        for (const d of roofs)
          this.decks[art.roofs.indexOf(d)].tiles.push(add(d.y));
        if (stack.length) this.grid.set(x * 100 + z, stack);
      }
    const near = (px: number, py: number, y: number) => {
      const candidates = this.tiles.filter((t) => t.y === y);
      const cost = (t: Tile) =>
        Math.hypot(
          art.width / 2 + t.x * art.scale - px,
          art.origin + project(t.z, y) * art.scale - py,
        );
      return candidates.reduce((a, b) => (cost(a) < cost(b) ? a : b));
    };
    const floor = (x: number, z: number) => this.at(x, z).find((t) => !t.y)!;
    const [left, right, small, large] = this.decks.map((d) => d.y);
    this.spawns = big
      ? [
          floor(-7, 16),
          near(675, 779, right),
          floor(7, 16),
          near(212, 750, left),
          near(270, 502, 12),
          near(663, 502, 12),
          near(373, 717, 6),
          near(573, 737, 5),
        ]
      : [
          floor(-5, -2),
          near(874, 507, right),
          floor(0, 11),
          near(287, 416, left),
        ];
    this.sites = big
      ? [
          floor(-4, -2),
          floor(4, -2),
          near(346, 700, left),
          near(450, 340, 15),
          floor(0, 17),
          near(110, 1032, small),
          near(798, 760, right),
          near(754, 1030, large),
        ]
      : [
          floor(1, -13),
          floor(-10, 9),
          near(776, 802, large),
          near(302, 397, left),
          floor(3, 15),
          near(150, 735, small),
          near(836, 493, right),
          floor(-3, -1),
        ];
    this.crates = (
      big
        ? [
            [-1, 7],
            [0, 6],
            [2, 5],
            [-1, 19],
            [-2, 20],
            [9, 12],
          ]
        : [
            [-1, 1],
            [0, -1],
            [2, 2],
            [8, 11],
            [-5, 13],
          ]
    ).map(([x, z]) => ({ tile: floor(x, z), hp: 28 }));
    this.stairs = [big ? near(494, 899, 0) : near(548, 540, 0)];
    for (const t of this.tiles) {
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        for (const to of this.at(t.x + dx, t.z + dz)) {
          const dy = to.y - t.y;
          if (
            Math.abs(dy) > 6 ||
            (Math.max(t.y, to.y) >= 12 && dy !== 0) ||
            (dx &&
              dz &&
              (dy ||
                ![this.at(t.x + dx, t.z), this.at(t.x, t.z + dz)].every((a) =>
                  a.some((v) => v.y === t.y),
                )))
          )
            continue;
          const kind =
            dy === 0
              ? "walk"
              : this.stairs.includes(dy > 0 ? t : to)
                ? "stairs"
                : dy < 0
                  ? "drop"
                  : dy >= 4
                    ? "double"
                    : "jump";
          t.links.push({ to, kind, cost: flight(kind) * 7 || dist(t, to) });
        }
      }
    }
    const link = (a: Tile, b: Tile, kind: Edge["kind"]) => {
      a.links.push({ kind, to: b, cost: flight(kind) * 6 });
      const down = kind === "stairs" ? "stairs" : "drop";
      if (kind !== "pad")
        b.links.push({ kind: down, to: a, cost: flight(down) * 6 });
      else this.pads.push(a);
    };
    link(
      this.stairs[0],
      big ? near(433, 724, left) : near(447, 368, left),
      "stairs",
    );
    if (big) {
      for (const s of [-1, 1]) {
        const bridge = near(470 + s * 270, 493, 12);
        const roof = s < 0 ? near(222, 674, 6) : near(716, 690, 5);
        link(roof, bridge, "double");
        link(
          near(470 + s * 95, 482, 12),
          near(470 + s * 50, 353, 15),
          "stairs",
        );
      }
      link(floor(-6, 6), near(110, 1030, 2), "pad");
      link(floor(1, -4), near(571, 730, 5), "pad");
    } else {
      link(floor(-4, 7), near(228, 745, 2), "pad");
      link(floor(0, -3), near(675, 528, 4), "pad");
    }
  }
  at(x: number, z: number) {
    return this.grid.get(Math.round(x) * 100 + Math.round(z)) ?? [];
  }
  cover(a: Point, b: Point) {
    return this.crates.find(
      (c) =>
        c.hp > 0 &&
        c.tile.y === a.y &&
        dist(a, c.tile) + dist(b, c.tile) < dist(a, b) + 0.24,
    );
  }
  visible(a: Point, b: Point) {
    if (Math.abs(a.y - b.y) > 1) return false;
    const n = Math.ceil(dist(a, b) * 2);
    for (let i = 1; i < n; i++)
      if (
        this.at(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n).some(
          (t) => t.y > a.y + 1 && t.y <= a.y + 6,
        )
      )
        return false;
    return true;
  }
  // A* on actual walkable surfaces. Keep bridge and street nodes distinct.
  route(start: Tile, end: Tile) {
    const cost = new Map([[start, 0]]),
      prev = new Map<Tile, [Tile, Edge]>();
    const open = [{ t: start, f: 0 }];
    while (open.length) {
      let k = 0;
      for (let i = 1; i < open.length; i++) if (open[i].f < open[k].f) k = i;
      const t = open.splice(k, 1)[0].t;
      if (t === end) break;
      for (const e of t.links) {
        const v = e.to,
          g = cost.get(t)! + e.cost;
        if (
          g >= (cost.get(v) ?? Infinity) ||
          this.crates.some((c) => c.hp > 0 && c.tile === v)
        )
          continue;
        cost.set(v, g);
        prev.set(v, [t, e]);
        open.push({ t: v, f: g + dist(v, end) + Math.abs(v.y - end.y) });
      }
    }
    const path: Edge[] = [];
    for (let t = end; prev.has(t);) {
      const [p, e] = prev.get(t)!;
      path.push(e);
      t = p;
    }
    return path.reverse();
  }
}
