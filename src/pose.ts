import { channels, expressions } from "./expressions";
import { bank, joints } from "./baked";
import { layer, clip, sample } from "./motion";
import * as pc from "playcanvas";
import { Sim, smooth, clamp } from "./sim";
const { sin, cos, abs } = Math;
export function rig(hero: pc.Entity) {
  const foot = new pc.Vec3();
  const contact = [NaN, NaN];
  const anchors = [new pc.Vec3(), new pc.Vec3()],
    planted = [false, false];
  let previous: Sim | undefined;
  let priorX = 0,
    priorY = 0,
    lastStride = 0;
  const knee = new pc.Vec3(),
    goal = new pc.Vec3();
  const rest = new Map<string, [pc.GraphNode, pc.Vec3]>();
  for (const n of hero.find(() => true) as pc.GraphNode[])
    rest.set(n.name, [n, n.getLocalPosition().clone()]);
  // Blender's bones point along local Y (towards -Z in game coordinates).
  function bone(
    name: string,
    x = 0,
    y = 0,
    z = 0,
    dx = 0,
    dy = 0,
    dz = 0,
    sx = 1,
    sy = 1,
    sz = 1,
  ) {
    const [b, p] = rest.get(name)!;
    b.setLocalEulerAngles(x, -z, y);
    b.setLocalPosition(p.x + dx, p.y - dz, p.z + dy);
    b.setLocalScale(sx, sz, sy);
  }
  const delta = new pc.Quat(),
    spinQ = new pc.Quat(),
    baseQ = new pc.Quat();
  const ids = joints.map((n) => rest.get(n)!);
  const mirrored = joints.map((n) =>
    rest.get(n.replace(/[LR]$/, (k) => (k === "L" ? "R" : "L")))!,
  );
  const hipRest = ids[0][0].getLocalRotation().clone();
  const last = ids.map(([node]) => node.getLocalRotation().clone());
  let lastTime = 0,
    flex = 0,
    speed = 0,
    oldVelocity = 0,
    priorSpeed = 0,
    braking = 0;
  const deg = 180 / Math.PI;
  function authored(g: Sim) {
    const s = g.dir,
      list = s === 1 ? ids : mirrored;
    list[0][0].setLocalRotation(hipRest);
    if (g.punch >= 0) {
      const frame = g.punch * 60,
        rows = clip(g)[2],
        weight = smooth(frame / 2) * smooth((rows.length - 1 - frame) / 3);
      const value = sample(g, frame);
      for (let i = 0; i < list.length; i++) {
        const [b, p] = list[i],
          j = i * 7;
        const local = b.getLocalPosition();
        if (!i) {
          // The root retains the glTF axis conversion, unlike its children.
          {
            delta.setFromEulerAngles(
              deg * value(3) * weight,
              s * deg * value(4) * weight,
              s * deg * value(5) * weight,
            );
            b.setLocalRotation(spinQ.mul2(hipRest, delta));
          }
          b.setLocalPosition(
            s * value(0) * weight + local.x * (1 - weight),
            (0.54 + value(2)) * weight + local.y * (1 - weight),
            -value(1) * weight,
          );
          continue;
        }
        b.setLocalPosition(
          local.x + (p.x + s * value(j) - local.x) * weight,
          local.y + (p.y + value(j + 1) - local.y) * weight,
          local.z + (p.z + value(j + 2) - local.z) * weight,
        );
        const scale = b.getLocalScale(),
          k = value(j + 6);
        b.setLocalScale(
          scale.x + (k - scale.x) * weight,
          scale.y + (k - scale.y) * weight,
          scale.z + (k - scale.z) * weight,
        );
        delta.setFromEulerAngles(
          deg * value(j + 3),
          s * deg * value(j + 4),
          s * deg * value(j + 5),
        );
        baseQ.copy(b.getLocalRotation());
        b.setLocalRotation(spinQ.slerp(baseQ, delta, weight));
      }
      return;
    }
    const [name, time] = layer(g),
      rows = bank[g.hero][name][2],
      f = clamp(time) * (rows.length - 1),
      a = rows[Math.floor(f)],
      b = rows[Math.ceil(f)],
      w = f % 1;
    const val = (j: number) => deg * 0.001 * (a[j] + w * (b[j] - a[j]));
    for (let i = 1; i < list.length; i++) {
      const node = list[i][0],
        j = i * 7 + 3;
      if (
        (name === "signatureWalk" ||
          name === "walk" ||
          name === "run" ||
          name === "surfrun") &&
        i >= 9
      )
        continue;
      if (
        name === "readyBreath" ||
        name === "signatureWalk" ||
        name === "duet" ||
        name === "handoff" ||
        name === "ultimate" ||
        name === "podium" ||
        g.beat > 0
      ) {
        const p = node.getLocalPosition(),
          scale = val(j + 3) / deg;
        node.setLocalPosition(
          p.x + (s * val(j - 3)) / deg,
          p.y + val(j - 2) / deg,
          p.z + val(j - 1) / deg,
        );
        if (scale > 0.1) node.setLocalScale(scale, scale, scale);
      }
      delta.setFromEulerAngles(val(j), s * val(j + 1), s * val(j + 2));
      node.setLocalRotation(spinQ.mul2(node.getLocalRotation(), delta));
    }
  }
  const facial = channels.map((k) => rest.get(k)?.[0]);
  let gazeX = 0,
    gazeY = 0;
  let lastFace = -1,
    start = 0;
  return function pose(g: Sim, inspect = false, angle = 0) {
    const { t, walk: w, storm: q, punch: p, face: f, dir: s } = g;
    const id = g.hero,
      fury = id === 1,
      tempo = [3.8, 5.3, 2.8, 2.4, 4.5][id];
    const elapsed = clamp(t - lastTime, 0, 0.043);
    if (previous !== g || inspect || t < lastTime) {
      flex = speed = 0;
      oldVelocity = g.vx;
    } else if (elapsed) {
      speed -= clamp(g.vx - oldVelocity, -20, 20) * 5;
      speed += (-165 * flex - 17 * speed) * elapsed;
      flex = clamp(flex + speed * elapsed, -9, 9);
      oldVelocity = g.vx;
    }
    const pain = smooth(g.hurt / 0.22),
      guard = Number(g.guard),
      won = Number(g.result > 0),
      lost = Number(g.result < 0);
    const dodge = sin(clamp(g.roll / 0.32) * Math.PI);
    const cross = Number(g.combo === 2),
      upper = Number(g.combo === 3);
    const air = +!g.ground,
      run =
        clamp(Math.hypot(g.vx, "vz" in g ? Number(g.vz) : 0) / 8) *
        (1 - air) *
        (1 - pain) *
        (1 - dodge),
      lift = clamp(g.vy / 13, -1, 1) * air;
    if ("neon" in g && g.neon) {
      const pace = Math.hypot(g.vx, Number("vz" in g ? g.vz : 0));
      braking =
        previous === g && g.ground && g.punch < 0 && !g.hurt
          ? clamp(
              braking * Math.exp(-elapsed * 13) +
                Math.max(0, priorSpeed - pace) * 0.14,
            )
          : 0;
      priorSpeed = pace;
    } else braking = 0;
    const brace = Math.sqrt(g.windup),
      rush = smooth(g.dash / 0.085),
      tired = g.fatigue * (1 - run) * (1 - air) * (1 - won);
    const sway = Math.sin(t * 14) * smooth(g.stagger / 0.18);
    const bounce =
        [0.084, 0.118, 0.067, 0.041, 0.091][id] * run * sin(w * 2 - 0.9),
      squish =
        0.15 * sin((g.land / 0.17) * Math.PI) +
        0.13 * guard +
        0.09 * braking +
        0.21 * brace +
        0.16 * rush +
        0.07 * tired +
        0.23 * dodge +
        0.14 * lost,
      breath =
        [0.032, 0.053, 0.027, 0.018, 0.041][id] *
        sin(t * tempo) *
        (1 + tired * 1.4);
    const wind = sin(clamp(p / 0.072) * Math.PI),
      jab = smooth((p - 0.042) / 0.034) * (1 - smooth((p - 0.115) / 0.15));
    const charge = smooth(q / 0.4) * (1 - smooth((q - 0.47) / 0.15)),
      blast = smooth((q - 0.49) / 0.17) * (1 - smooth((q - 0.92) / 0.41));
    const force = jab * (1 + 0.32 * g.smash) + blast,
      lean =
        rush * 16 -
        braking * 15 -
        brace * 18 +
        tired * 6 +
        sway * 9 +
        run * [16, 10, 5, 8, 20][id] +
        force * (21 - 12 * upper) -
        charge * 13 -
        wind * (7 + upper * 11) -
        pain * 23 +
        guard * 8 +
        dodge * 19 +
        lost * 8 +
        (fury ? 4 : 0);
    const liftBody =
      blast * [0.59, 0.12, 1.2, 0.38, 0.22][id] +
      won * ([0.13, 0.21, 0.39, 0.06, 0.18][id] * (1 + sin(t * tempo * 1.45))) +
      0;
    const spin = cross * jab * 74 + blast * [0, -5, 0, -12, 24][id];
    const bob = sin(t * tempo * 0.5);
    if (rest.has("BrowL"))
      for (const k of ["L", "R"])
        bone(
          "Brow" + k,
          0,
          0,
          (k === "L" ? -1 : 1) *
            (4 +
              10 * brace +
              7 * charge +
              5 * jab -
              17 * pain -
              21 * lost +
              2 * bob),
          0,
          0.059 * pain + 0.014 * bob,
        );

    const yaw = inspect
      ? angle
      : g.punch >= 0
        ? s * 36
        : f * (36 + run * 17 - 10 * g.zoom);
    hero.setPosition(inspect ? 0 : g.x, inspect ? 0 : g.y + liftBody, 0);
    const orbit = (g as import("./duel").Fighter).orbit;
    const turn =
      orbit && !g.ground && g.punch < 0 && !pain
        ? 1 - orbit / 0.36
        : g.tech
          ? 1 - g.tech / 0.3
          : g.airRoll && g.roll
            ? 1 - g.roll / 0.32
            : g.kickoff
              ? 1 - g.kickoff / 0.28
              : 0;
    const tilt = turn
      ? -s * 360 * smooth(turn)
      : g.launched && g.hurt
        ? s * 47 * sin(clamp(g.hurt / 0.49) * Math.PI)
        : 0;
    const theta = (tilt * Math.PI) / 180;
    if (tilt && !inspect)
      hero.setPosition(
        g.x + 1.68 * sin(theta),
        g.y + liftBody + 1.68 * (1 - cos(theta)),
        0,
      );
    hero.setEulerAngles(0, yaw, tilt);
    const recoil = sin(pain * Math.PI) * pain;

    if (rest.has("Crown"))
      bone(
        "Crown",
        (fury ? 1 : 0.28) * (1.8 * bob + 4 * lift),
        0,
        (fury ? 1 : 0.25) * (g.hair + flex + 1.3 * sin(t * 7) + s * wind * 3),
      );
    const hip = rest.get("Hip")![0];
    hip.setLocalPosition(
      s * (0.21 * jab - 0.12 * brace - 0.15 * pain),
      0.54 + bounce - squish,
      0,
    );
    const twist =
      run * cos(w) * 13 +
      s *
        (brace * 29 + wind * 24 - force * 17 + charge * 19 + spin + pain * 14);
    bone(
      "Chest",
      run * 6 + 5 * charge + lost * 13 - pain * 10,
      twist,
      -s * lean,
      force * s * 0.33,
      breath - 0.065 * charge - 0.12 * wind * upper,
      0.19 * force,
    );
    bone(
      "Head",
      -5 -
        run * 7 +
        tired * 8 +
        sway * 8 +
        lost * 9 -
        won * 9 +
        pain * 7 +
        lift * 6 +
        3 * sin(w * 2 - 0.68) * run,
      -twist * 0.84 - f * (run * 9 + 4) + 4 * sin(t * 2),
      s *
        (lean * 0.49 +
          3 * sin(t * 2.4) +
          lift * 4 +
          blast * -5 +
          jab * (17 - 25 * upper) -
          pain * 12 +
          recoil * 6 +
          won * 5 * bob),
      -s * 0.07 * force,
      breath + 0.04 * abs(lift),
      -0.045 * run,
    );
    const blink =
      1 -
      0.98 *
        (1 - force) *
        Math.pow(
          Math.max(
            0,
            cos(t * [2.13, 2.68, 1.79, 1.48, 2.36][id] + 1.3 + id * 0.31),
          ),
          150,
        );
    const rival = (g as import("./duel").Fighter).rival;
    const response =
      previous !== g || t < lastTime
        ? 1
        : 1 - Math.exp(-elapsed * (pain ? 12 : 32));
    const aimX = won
      ? 0
      : inspect
        ? g.beat && g.performance.startsWith("rival")
          ? 0.06 * s
          : 0.016 * sin(t * 6)
        : 0.082 * clamp((g.tx - g.x + (rival?.vx || 0) * 0.08) * 0.38, -1, 1) +
          sway * 0.05;
    const aimY =
      inspect || won
        ? 0
        : clamp(
            (g.ty - g.y - 1.95 + (rival?.vy || 0) * 0.055) * 0.02,
            -0.071,
            0.071,
          );
    gazeX += (aimX - gazeX) * response;
    gazeY += (aimY - gazeY) * response;
    for (const k of ["L", "R"]) {
      const side = k === "L" ? -1 : 1,
        a = side * s,
        lead = a > 0 ? 1 : 0,
        sw = sin(w) * a,
        up = Math.max(0, cos(w) * a);
      const focus = clamp(
        0.32 * clamp((g as import("./duel").Fighter).signatureTime || 0) * 2 +
          charge +
          brace * 0.86 +
          tired * 0.42 +
          wind * 0.7 +
          blast * 0.58 +
          guard * 0.52 +
          pain +
          lost * 0.65 +
          (fury ? 0.17 : 0),
      );
      if (rest.has("Lid" + k))
        bone(
          "Lid" + k,
          0,
          0,
          side * (focus * 11 - won * 7 + 5 * lost),
          0,
          -0.29 * (1 - blink) - 0.078 * focus + 0.044 * pain - 0.023 * tired,
          0.024 * focus,
        );
      bone(
        "Eye" + k,
        0,
        0,
        side * focus * 13,
        0,
        0,
        0,
        1,
        blink * (1 - focus * 0.32 - 0.065 * pain),
        1,
      );
      bone(
        "Look" + k,
        0,
        0,
        0,
        gazeX,
        0.003 +
          gazeY +
          0.061 * Math.cos(t * 14) * smooth(g.stagger / 0.18) +
          lift * 0.025,
        -0.006,
      );
      const extendedArm = cross ? 1 - lead : lead;
      const extend =
        extendedArm * jab +
        blast * (id === 1 || id === 3 ? lead + (1 - lead) * 0.62 : lead);
      const raise =
        guard * 27 +
        won *
          ([lead * 65, 42, 19, lead * 34, 50 - 36 * lead][id] +
            [9, 23, 5, 3, 17][id] * sin(t * tempo * 1.7 + a)) -
        brace * lead * 28 -
        tired * 11 +
        pain * 27 -
        lost * 33 +
        upper * jab * lead * 22 +
        blast * [0, -12, 26, 2, -12][id] +
        (fury ? 7 : 0);
      const punchBack = cross * jab * lead;
      const armSwing = run * sw * [39, 53, 26, 31, 45][id];

      bone(
        "Arm" + k,
        armSwing +
          air * (a * 18 + lift * 13) -
          extend * 19 -
          guard * 33 +
          29 * punchBack,
        side *
          (12 +
            sw * run * 24 +
            extend * (18 - 52 * cross) +
            won * 21 -
            guard * 38 -
            18 * punchBack),
        side *
          (raise +
            extend * (35 + g.aim * 26) +
            air * 10 -
            charge * 26 +
            sin(tempo * t + a) * (fury ? 7 : 3)),
        side * (0.12 * extend + won * 0.39 + blast * (1 - lead) * 0.14),
        (0.16 + g.aim * 0.22) * extend + guard * 0.19 + won * 0.24,
        -brace * lead * 0.39 - wind * 0.19 + guard * 0.33,
        1 + 0.5 * extend,
        1,
        1 + 0.46 * extend,
      );
      bone(
        "Elbow" + k,
        -15 - 15 * run + extend * 16,
        side * (extend * 13 - charge * 33),
        side * wind * 22,
        side * extend * 0.082,
        0,
        0.12 * extend,
      );
      bone(
        "Hand" + k,
        charge * 16,
        0,
        -side * extend * 34,
        0,
        0,
        0,
        1 + 0.22 * extend + 0.14 * upper * jab + 0.16 * blast * Number(fury),
        1 + 0.22 * extend + 0.14 * upper * jab + 0.16 * blast * Number(fury),
        1 + 0.22 * extend + 0.14 * upper * jab + 0.16 * blast * Number(fury),
      );
      const swing =
          run * (Math.asin(sw) * 0.47) + air * (a * 0.27 - lift * 0.19),
        rise = up * run * 0.31 + air * (0.12 + 0.09 * a * lift);
      bone(
        "Thigh" + k,
        -swing * 33,
        0,
        side * (air * 16 + force * 4),
        swing * s * 0.35 + side * force * 0.13,
        rise * 0.39,
        swing * 0.16,
      );
      bone(
        "Boot" + k,
        swing * 33 + up * run * 16 - lift * 18,
        0,
        -side * (air * 8 + force * 4),
        swing * s * 0.19,
        rise * 0.61 - bounce + squish,
        swing * 0.24,
      );
      if (run > 0) {
        // Linear support phase. The stride is measured in world distance, not elapsed time.
        const boot = rest.get("Boot" + k)![0],
          base = hero.getPosition();
        const theta = (yaw * Math.PI) / 180,
          travel = Math.asin(sw) / 1.97;
        foot.set(
          base.x + side * 0.6 * cos(theta) + (Math.sign(g.vx) || s) * travel,
          base.y + 0.31 + rise,
          base.z - side * 0.6 * sin(theta),
        );
        boot.setPosition(foot.lerp(boot.getPosition(), foot, run));
      }
    }
    const mouth =
      (g.performance === "caught" && g.beat ? 0.44 : 0) +
      0.24 * clamp(g.impact - 1) * Number(g.flash >= 0) +
      0.22 * lost +
      0.09 * tired * sin(t * 11) +
      tired * 0.21 +
      brace * 0.25 +
      blast +
      pain * 0.7 +
      won * 0.42 +
      upper * jab * 0.45;
    bone(
      "Mouth",
      0,
      0,
      0,
      0,
      id ? -mouth * 0.093 : 0,
      id ? 0.023 : 0.002,
      1 + pain * 0.26 + won * 0.28 - lost * 0.19,
      1 + mouth * (id ? 0.88 : 3.5),
      1,
    );
    bone(
      "Mantle",
      5 +
        g.capeAngle +
        s * flex +
        rush * 19 +
        run * 4 -
        lift * 3 +
        7 * sin(t * 5) +
        force * 9,
      -twist * 0.48,
      -s * 6,
    );
    bone(
      "Hem",
      (g.hemAngle - g.capeAngle) * 0.85 +
        sin(t * 6 - 1.6) * 13 +
        run * sin(w * 2 - 1) * 11,
      6 * sin(t * 4),
      s * 7 +
        flex * 1.45 +
        s * [5, 3, 10, 4, 8][id] * sin(t * 7 + w * 0.26) * (air + 0.45 * run),
    );
    if (id === 2 && rest.has("WingR")) {
      const flight =
        g.gliding ||
        g.preview === "ultimate" ||
        (g as import("./duel").Fighter).orbit > 0 ||
        q >= 0;
      for (const k of ["L", "R"]) {
        const sign = k === "L" ? -1 : 1;
        const wing = flight ? 1 + 0.13 * clamp(g.vy / 14) : air ? 0.81 : 0.59;
        bone(
          "Wing" + k,
          8 + sin(t * 5) * 6 + sign * flex * 1.3,
          sign * (flight ? 4 : 26),
          sign *
            ((flight ? 11 : -13) +
              sin(t * (flight ? 8 : 3.8) + sign * 0.12) * (flight ? 18 : 6) +
              clamp(g.vy, -15, 15) * 0.55),
          0,
          0,
          0,
          wing,
          wing,
          wing,
        );
      }
    }
    for (const k of ["Jaw", "LipL", "LipR"]) if (rest.has(k)) bone(k);
    const ribPulse =
      (0.5 + 0.5 * sin(t * tempo)) * (0.012 + tired * 0.02) - 0.018 * pain;
    for (const k of ["L", "R"])
      if (rest.has("Rib" + k))
        bone(
          "Rib" + k,
          0,
          0,
          0,
          (k === "L" ? -1 : 1) * ribPulse * 0.52,
          ribPulse * 0.4,
          -ribPulse * 0.45,
          1 + ribPulse,
          1 + ribPulse,
          1 + ribPulse * 0.5,
        );
    // Relax from the knuckles outward, keeping the impact wrist fixed.
    for (const k of ["L", "R"]) {
      const spread =
        (g.guard
          ? 0.88
          : air * 0.54 + run * 0.32 + 0.21 + 0.09 * sin(t * tempo)) *
        (1 - Math.max(jab, g.punch >= 0 ? 1 : 0));
      for (let i = 0; i < 5; i++) {
        const key = "Digit" + i + k;
        if (rest.has(key))
          bone(
            key,
            spread * (i === 4 ? -16 : 14 + i * 4),
            0,
            spread * (i - 2) * 4,
            0,
            spread * (i - 1.5) * 0.012,
            -spread * 0.009,
          );
      }
    }
    authored(g);
    if (!inspect && p < 0 && recoil) {
      const head = rest.get("Head")![0],
        v = head.getLocalScale(),
        a = 0.072 * recoil;
      head.setLocalScale(
        v.x * (1 + a),
        v.y * (1 + a * 0.4),
        v.z * (1 - a * 1.3),
      );
    }
    const expression =
      pain && (g as import("./duel").Fighter).percent > 90
        ? 10
        : !pain &&
            !won &&
            !lost &&
            !guard &&
            !charge &&
            q < 0 &&
            !jab &&
            !g.beat &&
            !g.preview &&
            Math.abs(g.tx - g.x) > 8
          ? 9
          : won
            ? 4
            : lost
              ? 5
              : pain
                ? g.launched || g.stagger
                  ? 8
                  : 1
                : guard ||
                    charge ||
                    (g.beat && ["arrival", "braceHit"].includes(g.performance))
                  ? 7
                  : q >= 0 || jab > 0.52
                    ? 2
                    : (g.beat > 0 &&
                          (g.performance.startsWith("taunt") ||
                            g.performance === "duelCall" ||
                            g.performance.startsWith("rival"))) ||
                        g.preview === "taunt"
                      ? 3
                      : tired > 0.3
                        ? 6
                        : 0;
    if (expression !== lastFace || previous !== g || t < start) {
      lastFace = expression;
      start = t;
    }
    const frames = expressions[id][expression],
      key =
        expression === 6 || expression === 9
          ? ((t - start) * 60) % (frames.length - 1)
          : Math.min(frames.length - 1, (t - start) * 60),
      a = frames[Math.floor(key)],
      b = frames[Math.ceil(key)];
    const mix = (i: number) => a[i] + (b[i] - a[i]) * (key % 1);
    for (let i = 0; i < facial.length; i++) {
      const node = facial[i];
      if (!node) continue;
      const j = i * 5,
        pos = node.getLocalPosition(),
        scale = node.getLocalScale();
      node.setLocalPosition(pos.x + s * mix(j + 1), pos.y, pos.z + mix(j + 2));
      node.setLocalScale(scale.x * mix(j + 3), scale.y, scale.z * mix(j + 4));
      delta.setFromEulerAngles(0, mix(j), 0);
      node.setLocalRotation(spinQ.mul2(node.getLocalRotation(), delta));
    }
    // Damp transitions without filtering contact frames or the Blender inspector.
    const damp =
      !inspect &&
      previous === g &&
      (g.punch < 0 || g.punch * 60 < Math.min(2, clip(g)[0] - 1)) &&
      !g.hurt &&
      !g.beat &&
      !g.hang &&
      !g.roll &&
      !g.tech;
    const blend = damp ? 1 - Math.exp(-Math.max(0, g.t - lastTime) * 47) : 1;
    for (let i = 1; i < ids.length; i++) {
      const joint = ids[i][0],
        rot = joint.getLocalRotation();
      if (damp) joint.setLocalRotation(spinQ.slerp(last[i], rot, blend));
      last[i].copy(joint.getLocalRotation());
    }
    lastTime = g.t;
    // Pin each support foot in world coordinates and solve the upper joint from leg length.
    for (const [i, k] of ["L", "R"].entries()) {
      const stance =
        !inspect &&
        g.ground &&
        g.punch < 0 &&
        !g.roll &&
        !g.hurt &&
        !g.recovery &&
        !g.dash &&
        !g.beat &&
        run > 0.48 &&
        cos(w) * (i ? 1 : -1) * s < -0.07;
      if (!stance) {
        planted[i] = false;
        continue;
      }
      const boot = rest.get("Boot" + k)![0],
        leg = rest.get("Thigh" + k)![0],
        a = anchors[i];
      const b = boot.getPosition(),
        root = hip.getPosition();
      if (planted[i] && previous === g) {
        a.y = g.y + 0.31;
        if (g.y > 0 && priorY > 0)
          a.x += clamp(g.x - priorX - g.vx * (g.t - lastStride), -0.07, 0.07);
      }
      if (!planted[i] || previous !== g || Math.abs(b.x - a.x) > 0.65) {
        a.copy(b);
        a.y = g.y + 0.31;
        planted[i] = true;
      }
      goal.lerp(b, a, smooth((run - 0.48) / 0.37));
      const dist = Math.max(0.01, root.distance(goal)),
        bend = Math.sqrt(Math.max(0.001, 0.195 - dist * dist * 0.25));
      knee.lerp(root, goal, 0.55);
      knee.x += s * bend * 0.32;
      knee.z += bend * 0.48;
      knee.lerp(leg.getPosition(), knee, 0.54);
      leg.setPosition(knee);
      boot.setPosition(goal);
    }
    // Keep the sole from skating as locomotion hands off to a pivot or dash.
    for (const [i, k] of ["L", "R"].entries()) {
      const boot = rest.get("Boot" + k)![0],
        p = boot.getPosition();
      const sole =
        !inspect &&
        g.ground &&
        g.punch < 0 &&
        !g.hurt &&
        Math.abs(g.vx) > 6 &&
        Math.abs(p.y - g.y - 0.31) < 0.008;
      if (
        sole &&
        previous === g &&
        g.y === 0 &&
        priorY === 0 &&
        Math.abs(g.x - priorX) < 0.27 &&
        Number.isFinite(contact[i])
      ) {
        // An extended leg releases by lifting the toe instead of dragging it.
        const edge = Math.abs(g.x - contact[i]);
        if (edge < 1.26) {
          boot.setPosition(contact[i], p.y, p.z);
        } else {
          const peel = smooth((edge - 1.26) / 0.28);
          boot.setPosition(
            contact[i] + (p.x - contact[i]) * peel,
            p.y + 0.065 * peel,
            p.z,
          );
        }
      }
      contact[i] =
        !inspect &&
        g.ground &&
        g.punch < 0 &&
        Math.abs(boot.getPosition().y - g.y - 0.31) < 0.008
          ? boot.getPosition().x
          : NaN;
    }
    priorX = g.x;
    priorY = g.y;
    lastStride = g.t;
    previous = g;
    if (!inspect && g.performance === "liftGrab" && g.beat && g.span > 0.4) {
      // Preserve the baked shoulder rotation while keeping the glove under the lifted fighter.
      const k = s > 0 ? "R" : "L",
        lift = smooth((g.span - g.beat) / 0.29),
        reach = smooth((g.span - g.beat) / 0.072);
      for (const [joint, dx, dy, z] of [
        ["Arm", 0.7, 1.21 + 0.32 * lift, 0.42],
        ["Elbow", 1.13, 1.02 + 0.65 * lift, 0.59],
        ["Hand", 1.71, 0.87 + 1.12 * lift, 0.52],
      ] as const) {
        const node = rest.get(joint + k)![0];
        foot.set(g.x + s * dx, g.y + dy, z);
        node.setPosition(foot.lerp(node.getPosition(), foot, reach));
      }
    }
    if (g.hang && !inspect) {
      // Keep the glove anchored at the lip while the chest swings below it.
      const k = s > 0 ? "R" : "L";
      const edge = g.x + s * 1.19;
      rest.get("Arm" + k)![0].setPosition(g.x + s * 0.72, -0.48, 0.27);
      rest.get("Elbow" + k)![0].setPosition(edge - s * 0.21, -0.25, 0.38);
      rest.get("Hand" + k)![0].setPosition(edge, 0.025, 0.48);
    }
  };
}
