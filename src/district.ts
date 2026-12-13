import type { Entity } from "playcanvas";
import type { Stage } from "./stage";
const templates = [
  "Span",
  "Vista",
  "Rotor",
  "Crown",
  "Garden",
  "Courier",
  "Rail",
];
export function prepareDistrict(root: Entity) {
  for (const key of templates) {
    const part = root.findByName(key);
    if (part) part.enabled = false;
  }
}
export function buildDistrict(root: Entity, stage: Stage) {
  const deck = root.findByName("Deck")!;
  const nodes: Entity[] = [];
  const distant: { node: Entity; x: number; y: number; z: number }[] = [];
  const rotors: { node: Entity; rate: number }[] = [];
  function place(
    name: string,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy = sx,
  ) {
    const source = root.findByName(name) as Entity;
    const node = source.clone();
    node.name = "District " + name;
    node.setLocalScale(name === "Vista" && x > stage.center ? -sx : sx, sy, sy);
    node.setLocalPosition(x, y, z);
    source.parent!.addChild(node);
    node.enabled = true;
    nodes.push(node);
    if (name === "Vista" || name === "Garden") distant.push({ node, x, y, z });
    return node;
  }
  const half = 9.21 * stage.width,
    center = stage.center;
  const core = Math.min(half, 10.2);
  deck.setLocalScale(core / 9.21, 1, 1);
  deck.setLocalPosition(center, 0, 0);
  const side = half - core,
    count = Math.max(1, Math.round(side / 6)),
    length = side / count;
  for (const sign of [-1, 1]) {
    for (let i = 0; i < count; i++)
      place(
        "Span",
        center + sign * (core + (i + 0.5) * length),
        0,
        0,
        length / 6,
        1,
      );
    const edge = center + sign * half * 0.84;
    place(
      "Vista",
      edge + sign * (half < 23 ? 5 : 0),
      -1.5,
      -10,
      half < 23 ? 0.8 : 1.16,
    );
    if (half > 22)
      place(
        "Vista",
        center + sign * half * 0.43,
        stage.ceiling - 14.4 + (stage.id === 0 ? sign * 1.37 : 0),
        -13,
        0.78,
      );
    if (half > 36) place("Vista", center + sign * half * 0.37, -1.7, -12, 0.83);
    if (stage.id) {
      place(
        "Garden",
        center + sign * half * 0.67,
        stage.ceiling - 9 + sign * 1.7,
        -17,
        0.75,
      );
      if (half > 25)
        place(
          "Garden",
          center + sign * half * 0.23,
          stage.ceiling - 13,
          -15,
          0.88,
        );
    } else {
      place(
        "Garden",
        center + sign * half * 0.62,
        stage.ceiling - 8,
        -16,
        0.59,
      );
      if (half > 24)
        place(
          "Garden",
          center + sign * half * 0.84,
          stage.ceiling - 13,
          -15,
          0.83,
        );
    }
    if (half < 24) continue;
    const wheel = place("Rotor", edge, 10.8, -9, 0.74);
    rotors.push({ node: wheel, rate: sign * 8 });
  }
  const monument = Math.min(1.12, half / 22);
  place("Crown", center, -1.2, -9, monument);
  const hub = place(
    "Rotor",
    center,
    monument * [6.2, 7.7, 4.26, 5.42, 6.12][stage.id] - 1.2,
    -7,
    monument * (stage.id === 2 ? 0.46 : 0.78),
  );
  rotors.push({ node: hub, rate: [4, 14, -6, 8, -5][stage.id] });
  if (half > 24) {
    const crest = place("Rotor", center, stage.ceiling - 10.4, -11, 1.21);
    rotors.push({ node: crest, rate: [5, -12, 7, 4, -8][stage.id] });
  }
  if (stage.id === 1) {
    const segments = Math.ceil((half * 1.24 + 8) / 10);
    for (let i = 0; i < segments; i++)
      place(
        "Rail",
        center + 10 * (i - (segments - 1) * 0.5),
        -1.2 + monument * 11.82 - 1,
        -6.5,
        1,
      );
  }
  const moving = stage.id ? place("Courier", center, 0, -6, monument) : null;
  return {
    step(
      time: number,
      cx: number,
      cy: number,
      quality: number,
      height: number,
    ) {
      if (moving) {
        const event = time ? stage.intensity : 0;
        const kind = stage.id;
        if (kind === 1) {
          moving.setLocalPosition(
            center + half * 0.62 * Math.sin(0.38 * time),
            -1.2 + monument * 12.92,
            -6,
          );
        } else {
          const h = [0, 0, 4.26, 5.42, 6.12][kind];
          moving.setLocalPosition(center, -1.2 + monument * h, -6);
          moving.setLocalEulerAngles(
            0,
            0,
            time * [0, 0, 11, -8, 24][kind] + event * 92,
          );
          const s = monument * ([0, 0, 0.84, 1.12, 1.05][kind] + 0.29 * event);
          moving.setLocalScale(s, s, s);
        }
      }
      for (const { node, x, y, z } of distant) {
        const garden = node.name === "District Garden";
        node.enabled = !garden || (quality < 2 && height < 28);
        if (!node.enabled) continue;
        node.setLocalPosition(
          x + (cx - center) * 0.125,
          y + (cy - 5) * 0.09 + (garden ? 0.49 * Math.sin(x + time * 0.73) : 0),
          z,
        );
      }
      for (const { node, rate } of rotors)
        node.setLocalEulerAngles(
          0,
          0,
          time * rate + (time ? stage.intensity * 72 : 0),
        );
    },
    destroy() {
      nodes.forEach((n) => n.destroy());
      deck.setLocalScale(1, 1, 1);
      deck.setLocalPosition(-0.54, 0, 0);
    },
  };
}
