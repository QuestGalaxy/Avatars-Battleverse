// Deterministic skyline paintings for the orthographic camera. All foreground landmarks are meshes.
import sharp from "sharp";
const themes = [
  ["harbor", "1b1951", "e26865", "ffcd76", "12284d", "104465"],
  ["temple", "3d3c94", "fa9e99", "fff5c5", "332651", "b679a6"],
  ["smelter", "180f2b", "b82021", "ff9e35", "260e20", "5b1724"],
  ["glacier", "051136", "135c9d", "69fff2", "082548", "21679b"],
  ["ruins", "0b2540", "128976", "f4e676", "092e32", "0c5242"],
];
for (const [id, a, b, c, d, e] of themes) {
  let seed = 4632 + id.charCodeAt(0) * 23 + id.length;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const fire = id === "smelter",
    night = id === "glacier",
    sea = id === "harbor",
    jungle = id === "ruins",
    sunX = night ? 1570 : 324,
    sunY = night ? 217 : 294;
  let out =
    '<svg width="1920" height="1080" xmlns="http://www.w3.org/2000/svg"><defs>';
  function gradient(n, colors) {
    out +=
      '<linearGradient id="' +
      n +
      '" x2="0" y2="1">' +
      colors
        .map(
          ([color, op], i) =>
            '<stop offset="' +
            i / (colors.length - 1) +
            '" stop-color="#' +
            color +
            '" stop-opacity="' +
            op +
            '"/>',
        )
        .join("") +
      "</linearGradient>";
  }
  gradient("sky", [
    [a, 1],
    [b, 1],
    [c, 1],
  ]);
  gradient("mist", [
    [b, 0],
    [c, 0.41],
    [e, 0.15],
  ]);
  gradient("depth", [
    [e, 1],
    [a, 1],
  ]);
  gradient("veil", [
    [a, 0.25],
    [d, 0.03],
    [a, 0.72],
  ]);
  out +=
    '<radialGradient id="bloom"><stop stop-color="#' +
    c +
    '" stop-opacity=".68"/><stop offset="1" stop-color="#' +
    c +
    '" stop-opacity="0"/></radialGradient></defs>';
  const fill = (v) => (v[0] === "@" ? "url(#" + v.slice(1) + ")" : "#" + v);
  function rect(x, y, w, h, col, op = 1) {
    out +=
      '<rect x="' +
      x +
      '" y="' +
      y +
      '" width="' +
      w +
      '" height="' +
      h +
      '" fill="' +
      fill(col) +
      '" opacity="' +
      op +
      '"/>';
  }
  function oval(x, y, w, h, col, op = 1) {
    out +=
      '<ellipse cx="' +
      x +
      '" cy="' +
      y +
      '" rx="' +
      w +
      '" ry="' +
      h +
      '" fill="' +
      fill(col) +
      '" opacity="' +
      op +
      '"/>';
  }
  function shape(path, col, op = 1) {
    out +=
      '<path d="' + path + '" fill="' + fill(col) + '" opacity="' + op + '"/>';
  }
  rect(0, 0, 1920, 670, "@sky");
  oval(sunX, sunY, 517, 485, "@bloom");
  oval(sunX, sunY, 81, 81, c, 0.94);
  for (let j = 0; j < 720; j++)
    oval(rand() * 1920, rand() * 436, rand() * 2, rand() * 2, c, rand() * 0.9);
  if (night)
    for (let j = 0; j < 500; j++)
      rect(
        j * 4,
        105 + 45 * Math.sin(j * 0.022) + Math.cos(j * 0.061) * 43,
        5,
        110 + rand() * 75,
        "@mist",
        0.25 + Math.sin(j * 0.051) * 0.15,
      );
  for (let j = 0; j < 70; j++) {
    const x = rand() * 1920,
      y = rand() * 380 + 118;
    for (let k = 0; k < 12; k++)
      oval(
        x + rand() * 295,
        y - rand() * 18,
        rand() * 142,
        rand() * 17,
        j % 2 ? a : c,
        0.045,
      );
  }
  // Continuous ridgelines and scattered cliff faces keep distant peaks distinct.
  for (let i = 0; i < 4; i++) {
    const heights = [],
      y = 315 + i * 78,
      offset = rand() * 9;
    let path = "M-20 710";
    for (let x = -20; x <= 1940; x += 7) {
      const h =
        y +
        Math.sin(x * 0.011 + offset) * 52 +
        Math.sin(0.027 * x + offset) * 23 +
        Math.cos(x * 0.0047 + i) * 61 +
        rand() * 12;
      heights.push([x, h]);
      path += "L" + x + " " + h;
    }
    shape(path + "V710Z", d, 0.56 + i * 0.105);
    for (const [j, [x, h]] of heights.entries()) {
      if (j < 1 || j + 1 === heights.length) continue;
      const onSlope = heights[j - 1][1] > h;
      if (onSlope)
        shape(
          "M" + x + " " + h + "l-7 " + (heights[j - 1][1] - h) + " -24 65Z",
          c,
          0.055,
        );
      if (night && onSlope)
        shape(
          "M" +
            x +
            " " +
            h +
            "l-7 " +
            (heights[j - 1][1] - h) +
            " -5 " +
            (rand() * 22 + 6) +
            "Z",
          "daeaff",
          0.52,
        );
      if (jungle) oval(x, h, rand() * 21 + 14, rand() * 24 + 9, d, 0.84);
      if (!jungle && j % 4 === 0 && i > 1) {
        const tall = 16 + rand() * 32;
        shape(
          "M" + x + " " + (h - tall) + "l-7 " + (tall + 9) + "h14Z",
          d,
          0.72,
        );
      }
    }
    rect(0, y - 98, 1920, 222, "@mist", 0.59);
  }
  rect(0, 590, 1920, 490, "@depth");
  rect(0, 571, 1920, 132, "@mist", 0.72);
  for (let j = 0; j < 75; j++)
    oval(rand() * 1920, 590 + rand() * 53, 184, rand() * 13 + 4, c, 0.046);
  if (sea || fire || night) {
    for (let i = 0; i < 3100; i++) {
      const x = rand() * 1920,
        y = rand() * 488 + 590;
      rect(
        x,
        y,
        rand() * 75 + 3,
        rand() * 3 + 0.5,
        rand() > 0.76 ? c : b,
        rand() * 0.49,
      );
      if (Math.abs(x - sunX) < rand() * 109)
        rect(x, y, rand() * 70, 3, c, 0.67);
    }
  }
  for (let j = 0; j < 60; j++) {
    const x = rand() * 1920,
      y = rand() * 450 + 590,
      h = rand() * 220 + 128;
    if (fire) {
      rect(x, y - h, 45, h, d);
      rect(x - 7, y - h, 59, 19, d);
      for (let k = 1; k < 5; k++) rect(x, y - h + k * 32, 45, 5, c, 0.76);
      oval(x + 21, y - h, 82, 75, "@bloom");
      for (let t = 0; t < 9; t++)
        oval(x + 19 + t * 9, y - h - t * 13, rand() * 38 + 22, 45, a, 0.22);
    } else if (night || jungle) {
      for (let n = 0; n < 6; n++) {
        const xx = x + n * 21,
          yy = y + rand() * 55;
        rect(xx, yy - h * 0.57, 9, h * 0.61, d);
        if (night)
          for (let k = 0; k < 3; k++)
            shape(
              "M" + xx + " " + (yy - h * 0.87 + k * 52) + "l-58 126h116Z",
              d,
            );
        else
          for (let k = 0; k < 8; k++)
            oval(
              xx + rand() * 90 - 45,
              yy - h * 0.62 + rand() * 82,
              55,
              rand() * 44 + 27,
              k % 2 ? e : d,
              0.81,
            );
      }
    } else if (sea && j % 7 === 0) {
      shape("M" + x + " " + y + "l-93 -21 26 41h117l33 -41Z", d);
      rect(x, y - 165, 5, 165, d);
      shape("M" + x + " " + (y - 148) + "l-68 124h67Z", c, 0.58);
      shape("M" + (x + 8) + " " + (y - 140) + "l63 115h-63Z", d);
    } else if (!sea && j % 6 === 0) {
      shape("M" + x + " " + y + "l-113 -26 16 94 77 95 105 -122 31 -62Z", d);
      oval(x, y - 22, 136, 27, c, 0.63);
      for (let k = 0; k < 3; k++) {
        rect(x - 34, y - 98 - k * 54, 68, 56, d);
        shape("M" + x + " " + (y - 140 - k * 54) + "l-97 48 97 -7 97 7Z", d);
      }
      rect(x - 56, y, 11, 213, c, 0.49);
    }
  }
  rect(0, 0, 1920, 1080, "@veil");
  out += "</svg>";
  await sharp(Buffer.from(out))
    .blur(1.42)
    .webp({ quality: 89 })
    .toFile("public/" + id + ".webp");
}
