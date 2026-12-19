// Arena IDs are part of the wire protocol. Append new worlds, never reorder.
export const districts = [
  {
    name: "Neon District",
    sky: "night-city",
    backdrop: "neon-rain",
    hint: "Break the power relay to stun nearby rivals.",
    accent: 0x41faff,
    alt: 0xff429f,
    layout: [0.44, 0.31, 0.28, 0.49, 0.245, 0.165, 0.55, 0.44],
  },
  {
    name: "Pirate Harbor",
    sky: "harbor",
    backdrop: "harbor-sunset",
    hint: "Watch for the cannon volley across the pier.",
    accent: 0xffae42,
    alt: 0x43efff,
    layout: [0.49, 0.29, 0.245, 0.39, 0.32, 0.2, 0.54, 0.5],
  },
  {
    name: "Sky Temple",
    sky: "temple",
    backdrop: "temple-dawn",
    hint: "Ride the updraft. Air control lasts longer here.",
    accent: 0xffdc80,
    alt: 0xff708f,
    layout: [0.37, 0.37, 0.275, 0.54, 0.2, 0.145, 0.61, 0.38],
  },
  {
    name: "Lava Factory",
    sky: "smelter",
    backdrop: "smelter-fire",
    hint: "Jump clear of the glowing furnace lanes.",
    accent: 0xff5726,
    alt: 0xffcc33,
    layout: [0.52, 0.26, 0.22, 0.45, 0.32, 0.18, 0.51, 0.54],
  },
  {
    name: "Frozen Outpost",
    sky: "glacier",
    backdrop: "glacier-lights",
    hint: "Brake early on the ice. Watch the bridge cracks.",
    accent: 0x7fffff,
    alt: 0xa597ff,
    layout: [0.39, 0.36, 0.3, 0.35, 0.325, 0.19, 0.58, 0.45],
  },
  {
    name: "Jungle Ruins",
    sky: "ruins",
    backdrop: "ruins-mist",
    hint: "Keep moving when the root traps glow.",
    accent: 0x93ff53,
    alt: 0xffbc42,
    layout: [0.43, 0.33, 0.26, 0.55, 0.235, 0.15, 0.55, 0.47],
  },
] as const;
export const firstDistrict = 5;
export const isDistrict = (id: number) =>
  Number.isInteger(id) &&
  id >= firstDistrict &&
  id < firstDistrict + districts.length;
export const district = (id: number) => districts[id - firstDistrict];
