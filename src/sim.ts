export const step = 1 / 120,
  platforms = [
    [-9.75, 8.67, 0],
    [-7.8, -4.16, 3.52],
    [5.21, 8.85, 3.52],
  ];
export const clamp = (x: number, l = 0, h = 1) => Math.max(l, Math.min(h, x));
export function smooth(x: number) {
  x = clamp(x);
  return x * x * (3 - 2 * x);
}
export class Sim {
  waveX = 0;
  waveY = 0;
  hero = 0;
  gliding = false;
  slip = 0;
  agility = 1;
  drift = 1;
  surfaces: number[][] = platforms;
  action = "jab";
  performance = "";
  beat = 0;
  span = 1;
  preview = "";
  phase = 0;
  hang = 0;
  tech = 0;
  recovery = 0;
  kickoff = 0;
  airRoll = false;
  launched = false;
  brake = 0;
  element = 0;
  impact = 1;

  aim = 0;
  dash = 0;
  windup = 0;
  smash = 0;
  fatigue = 0;
  stagger = 0;
  hair = 0;
  hairSpeed = 0;

  combo = 0;
  guard = false;
  roll = 0;
  hurt = 0;
  result = 0;
  counter = 0;
  ice = 0;
  rage = 0;
  capeAngle = 0;
  capeVelocity = 0;
  hemAngle = 0;
  hemVelocity = 0;
  cloth(d: number) {
    this.hairSpeed +=
      ((clamp(-this.vx * 0.55, -6, 6) - this.hair) * 182 -
        this.hairSpeed * 14) *
      d;
    this.hair += this.hairSpeed * d;
    const target = clamp(Math.abs(this.vx) * 1.9 - this.vy * 1.1, -18, 28);
    this.capeVelocity +=
      ((target - this.capeAngle) * 148 - this.capeVelocity * 15) * d;
    this.capeAngle += this.capeVelocity * d;
    this.hemVelocity +=
      ((this.capeAngle - this.hemAngle) * 88 - this.hemVelocity * 10) * d;
    this.hemAngle += this.hemVelocity * d;
  }
  t = 0;
  x = -1.94;
  y = 0;
  vx = 0;
  vy = 0;
  dir = 1;
  face = 1;
  walk = 0;
  ground = true;
  jumps = 0;
  coyote = 0.09;
  buffer = 0;
  land = 0;
  punch = -1;
  storm = -1;
  cd = 0;
  freeze = 0;
  connected = false;
  flash = -1;
  ix = 0;
  iy = 0;
  tx = 2.06;
  ty = 1.95;
  dx = 0;
  dy = 0;
  damage = 0;
  stun = 0;
  hits = 0;
  falls = 0;
  spin = 0;
  sound = (name: string) => {};
  jump() {
    this.buffer = 0.11;
  }
  strike() {
    if (this.storm < 0 && this.punch < 0) {
      this.punch = 0;
      this.connected = false;
      this.sound("swing");
    }
  }
  special() {
    if (this.cd <= 0 && this.storm < 0) {
      this.dir = this.tx >= this.x ? 1 : -1;
      this.storm = 0;
      this.punch = -1;
      this.connected = false;
      this.cd = 5;
      this.sound("charge");
    }
  }
  get zoom() {
    return smooth(this.storm / 0.44) * (1 - smooth((this.storm - 0.9) / 0.51));
  }
  hit(big: boolean) {
    this.ix = this.tx - this.dir * 0.99;
    this.iy = this.ty;
    this.connected = true;
    this.hits++;
    this.flash = 0;
    this.freeze = big ? 0.08 : 0.052;
    this.damage += big ? 35 : 12;
    this.stun = big ? 0.48 : 0.31;
    this.dx = this.dir * ((big ? 16 : 8) + this.damage * 0.108);
    this.dy = big ? 10 : 6;
    this.sound(big ? "thunder" : "hit");
  }
  tick(axis: number, d = step) {
    if (this.freeze > 0) {
      this.freeze -= d;
      return;
    }
    this.t += d;
    this.cd = Math.max(0, this.cd - d);
    this.land = Math.max(0, this.land - d);
    if (this.flash >= 0) this.flash = this.flash > 0.37 ? -1 : this.flash + d;
    if (this.storm >= 0) {
      this.storm += d;
      this.face += (this.dir - this.face) * Math.min(1, d * 21);
      if (
        this.storm >= 0.68 &&
        !this.connected &&
        Math.abs(this.tx - this.x) < 16 &&
        Math.abs(this.ty - this.y - 2) < 12
      )
        this.hit(true);
      if (this.storm > 1.41) this.storm = -1;
    }
    if (this.punch >= 0) {
      this.punch += d;
      const gap = (this.tx - this.x) * this.dir;
      if (
        this.punch >= 4 / 60 &&
        this.punch < 7 / 60 &&
        !this.connected &&
        gap >= -0.31 &&
        gap <= 4.25 &&
        Math.abs(this.ty - this.y - 1.75) < 1.58
      )
        this.hit(false);
      if (this.punch >= 16 / 60) this.punch = -1;
    }
    this.move(axis, d);
    if (this.storm < 0) {
      if (this.y < -4.6) {
        this.falls++;
        this.x = -1.94;
        this.y = 1;
        this.vx = this.vy = 0;
        this.dir = 1;
      }
    }
    this.stun -= d;
    if (this.stun > 0) {
      this.dy -= 19 * d;
      this.spin += this.dx * d * 16;
    } else {
      // The drone yields to VOLT and returns to its anchor after he passes.
      const offset = 2.06 - this.x;
      const target =
        Math.abs(offset) < 3.38 && this.y < 2.65
          ? this.x + 3.38 * (offset >= 0 ? 1 : -1)
          : 2.06;
      this.dx += ((target - this.tx) * 32 - 9 * this.dx) * d;
      this.dy +=
        ((1.95 + 0.15 * Math.sin(this.t * 3) - this.ty) * 32 - 9 * this.dy) * d;
      this.spin *= 1 - 9 * d;
    }
    this.tx += this.dx * d;
    this.ty += this.dy * d;
    if (Math.abs(this.tx) > 12 || this.ty > 10) {
      this.tx = 2.06;
      this.ty = 3;
      this.stun = this.damage = this.dx = this.dy = this.spin = 0;
    }
  }
  bounds: [number, number] = [-13, 13];
  gravity = 31;
  mobility = 1;
  move(axis: number, d: number, speed = 8.35, launched = false) {
    this.cloth(d);
    if (this.storm < 0) {
      if (
        this.buffer > 0 &&
        (this.ground || this.coyote > 0 || this.jumps < 2)
      ) {
        this.jumps = this.ground || this.coyote > 0 ? 1 : 2;
        this.vy =
          this.jumps === 1
            ? [16.7, 15.5, 17.35, 16.15, 16.9][this.hero]
            : [15, 14.2, 16.3, 15.4, 14.8][this.hero];
        this.ground = false;
        this.coyote = 0;
        this.buffer = 0;
        this.sound("jump");
      }
      this.buffer -= d;
      if (Math.abs(axis) > 0.12 && this.punch < 0) this.dir = Math.sign(axis);
      this.face += (this.dir - this.face) * Math.min(1, 22 * d);
      const accel =
        (this.ground
          ? this.slip
            ? 10
            : axis
              ? (axis * this.vx < 0 ? 101 : 59) * this.agility
              : [76, 54, 62, 68, 71][this.hero]
          : (axis ? (axis * this.vx < 0 ? 47 : 38) : 9) * this.drift) * d;
      if (!launched)
        this.vx += clamp(axis * speed * this.mobility - this.vx, -accel, accel);
      this.x = clamp(this.x + this.vx * d, ...this.bounds);
      this.walk += Math.abs(this.vx) * d * 1.97;
      const old = this.y,
        was = this.ground;
      this.vy -= this.gravity * d;
      this.y += this.vy * d;
      this.ground = false;
      for (const [a, b, h] of this.surfaces) {
        if (
          this.x >= a &&
          this.x <= b &&
          old >= h &&
          this.y <= h &&
          this.vy <= 0
        ) {
          if (!was && this.vy < -4) this.land = 0.17;
          this.y = h;
          this.vy = 0;
          this.ground = true;
          this.jumps = 0;
          this.coyote = 0.09;
        }
      }
      if (!this.ground) {
        this.coyote -= d;
        if (this.coyote <= 0) this.jumps = Math.max(1, this.jumps);
      }
    }
  }
}
