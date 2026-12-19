import catalog from "./streetkit.json";
export type StreetAsset = keyof typeof catalog;
let library: DataView | undefined;
let pending: Promise<void> | undefined;

// One shared download. A failed load leaves the arena loader free to retry.
export function prepareStreetKit() {
  return (pending ??= fetch("/streetkit.bin")
    .then(async (response) => {
      if (!response.ok) throw Error("Street kit unavailable");
      const data = await response.arrayBuffer();
      for (const [start, n, m] of Object.values(catalog)) {
        if (start + 10 * n + 2 * m > data.byteLength)
          throw Error("Incomplete street kit");
      }
      library = new DataView(data);
    })
    .catch((e) => {
      pending = undefined;
      throw e;
    }));
}

export type Geometry = {
  positions: number[];
  colors: number[];
  indices: number[];
};
export function batchKit(mesh: Geometry, layer = 2) {
  const data = library;
  if (!data) throw Error("Load the street kit before building a map");
  return (
    name: StreetAsset,
    x: number,
    y: number,
    z: number,
    yaw = 0,
    scale: number | number[] = 1,
    accent = 0x45faff,
  ) => {
    const [offset, count, indices] = catalog[name],
      base = mesh.positions.length / 3;
    const [sx, sy, sz] =
      typeof scale === "number" ? [scale, scale, scale] : scale;
    const cs = Math.cos(yaw),
      sn = Math.sin(yaw);
    let i = offset;
    for (let v = 0; v < count; v++, i += 10) {
      const a = (data.getInt16(i, true) * sx) / 4096,
        b = (data.getInt16(i + 2, true) * sy) / 4096,
        c = (data.getInt16(i + 4, true) * sz) / 4096;
      mesh.positions.push(x + a * cs + c * sn, y + b, z + c * cs - a * sn);
      let rgb =
        data.getUint8(i + 6) * 65536 +
        data.getUint8(i + 7) * 256 +
        data.getUint8(i + 8);
      if (rgb === 0x45faff) rgb = accent;
      mesh.colors.push(
        (rgb >> 16) / 255,
        ((rgb >> 8) & 255) / 255,
        (rgb & 255) / 255,
        layer + data.getUint8(i + 9),
      );
    }
    for (let j = 0; j < indices; j++, i += 2)
      mesh.indices.push(base + data.getUint16(i, true));
  };
}
