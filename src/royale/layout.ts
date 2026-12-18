// Art-space calibration for the two orthographic environment textures.
// The same projection is used by PlayCanvas, walkable hulls, shadows and VFX.
export const pitch = 0.56,
  up = Math.sqrt(1 - pitch * pitch);
export const project = (z: number, y: number) => z * pitch - y * up;
type Polygon = number[][];
export function inside(x: number, z: number, hull: Polygon) {
  let hit = false;
  for (let i = 0, j = hull.length - 1; i < hull.length; j = i++) {
    const [a, b] = hull[i],
      [c, d] = hull[j];
    if (b > z !== d > z && x < a + ((c - a) * (z - b)) / (d - b)) hit = !hit;
  }
  return hit;
}
export const layouts = {
  4: {
    width: 1086,
    height: 1448,
    scale: 39,
    origin: 739,
    floor: [
      [40, 565],
      [301, 360],
      [466, 330],
      [649, 330],
      [1020, 508],
      [1036, 905],
      [557, 1247],
      [518, 1247],
      [74, 912],
    ],
    roofs: [
      {
        y: 5,
        hull: [
          [35, 421],
          [353, 329],
          [470, 370],
          [145, 478],
        ],
      },
      {
        y: 4,
        hull: [
          [640, 527],
          [814, 474],
          [752, 441],
          [870, 401],
          [1042, 460],
          [874, 552],
          [750, 516],
          [748, 562],
        ],
      },
      {
        y: 2,
        hull: [
          [66, 743],
          [155, 700],
          [264, 744],
          [157, 788],
        ],
      },
      {
        y: 3,
        hull: [
          [608, 798],
          [948, 666],
          [1052, 712],
          [797, 883],
        ],
      },
    ],
  },
  8: {
    width: 941,
    height: 1672,
    scale: 29,
    origin: 1040,
    floor: [
      [24, 909],
      [158, 832],
      [388, 798],
      [426, 767],
      [521, 767],
      [855, 854],
      [910, 903],
      [890, 1205],
      [629, 1411],
      [489, 1491],
      [436, 1491],
      [261, 1394],
      [57, 1212],
    ],
    roofs: [
      {
        y: 6,
        hull: [
          [34, 711],
          [317, 629],
          [454, 705],
          [166, 818],
        ],
      },
      {
        y: 5,
        hull: [
          [534, 727],
          [697, 663],
          [860, 778],
          [735, 844],
        ],
      },
      {
        y: 2,
        hull: [
          [24, 1027],
          [114, 994],
          [198, 1040],
          [110, 1079],
        ],
      },
      {
        y: 3,
        hull: [
          [660, 1032],
          [847, 954],
          [922, 997],
          [770, 1098],
        ],
      },
      {
        y: 12,
        hull: [
          [129, 469],
          [808, 469],
          [821, 515],
          [118, 515],
        ],
      },
      {
        y: 15,
        hull: [
          [251, 328],
          [376, 306],
          [412, 325],
          [602, 325],
          [661, 311],
          [701, 329],
          [541, 364],
          [395, 364],
        ],
      },
    ],
  },
};
