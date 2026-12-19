import { pushOnDeck } from "./neon.ts";
import { behindCover } from "./scenery.ts";
import { titles, launch, closes, middle } from "./links.ts";
import { timing } from "./timing.ts";
import { Stage } from "./stage.ts";
import { emit, slots, stepField, techniques, type Field } from "./schools.ts";
import { clip, tip } from "./motion.ts";
import { Sim, step, clamp, smooth, platforms } from "./sim.ts";
export const styles = [
  {
    title: "Heartstorm Nova",
    speed: 9.7,
    pace: 1.12,
    power: 1,
    reach: 9,
    damage: 29,
    cd: 7,
    color: "#43eaff",
  },
  {
    title: "Rage Overload",
    speed: 7.6,
    pace: 0.89,
    power: 1.1,
    reach: 5.65,
    damage: 36,
    cd: 8,
    color: "#ff417b",
  },
  {
    title: "Heaven’s Judgment",
    speed: 8.71,
    pace: 1.035,
    power: 1.15,
    reach: 7.5,
    damage: 30,
    cd: 8,
    color: "#ffd866",
  },
  {
    title: "Absolute Zero",
    speed: 8.45,
    pace: 1,
    power: 1.04,
    reach: 7,
    damage: 23,
    cd: 7.5,
    color: "#8deeff",
  },
  {
    title: "Supernova",
    speed: 9.1,
    pace: 1.04,
    power: 1.155,
    reach: 4.7,
    damage: 33,
    cd: 7,
    color: "#ff792b",
  },
];
export class Fighter extends Sim {
  z = 0;
  airChase = 0;
  // Flat fields travel with fighter snapshots, including rollback and reconnects.
  runHits = 0;
  runDamage = 0;
  runAt = -10;
  runTarget = -1;
  impactZ = 0;
  vz = 0;
  neon = false;
  arenaWidth = 1;
  gateLock = 0;
  wallSprint = 0;
  airTurn = false;
  throwLink = 0;
  wallNormal = 0;

  terrain = platforms;
  environmentLock = 0;
  field?: Field;
  relay = 0;
  juggle = 0;
  armor = 0;
  third = false;
  orbit = 0;
  // A single input on the existing directional special spends a hero resource.
  signatureTime = 0;

  signature() {
    this.signatureTime = 0.54;
  }
  shard = 0;
  chargeHeld = false;
  hitPause = 0;
  stopLength = 0;
  advanceQueue = 0;
  queuedHop = false;
  // Input sampled at release rotates the original launch, never the previous correction.
  launchX = 0;
  launchY = 0;
  launchPending = false;
  contactDir = 1;
  contactRise = 0;
  contactForce = 0;

  runCharge = 0;
  plasma = 0;
  mine = 0;
  mineZ = 0;
  lavaZ = 0;
  wallZ = 0;
  shelfZ = 0;
  mineX = 0;
  mineY = 0;
  burstTime = 0;
  breakIce = 0;
  get stride() {
    if (this.hero === 0) return 1 + this.element * 0.033;
    if (
      this.hero === 3 &&
      (this.slip || (this.shelf && Math.abs(this.y - this.shelfY) < 0.05))
    )
      return 1.24;
    return this.gliding ? 1.22 : this.overheat ? 0.81 : 1;
  }

  shelf = 0;
  shelfX = 0;
  shelfY = 0;
  history: string[] = [];
  dust = 0;
  dustX = 0;
  dustY = 0;
  jumpQueue = 0;
  stick = 0;
  sweet = false;
  deflect = 0;
  escaped = false;
  route = -1;
  confirmed = 0;
  bufferedRoute = -1;
  precision = false;
  bufferedPrecision = false;
  // Hold away on the confirmed second beat to trade launch distance for pursuit.
  bufferReturn = false;
  returnHit = false;
  completed = -1;
  completions = 0;
  markTime = 0;
  pursuit = 0;
  scar = 0;
  scarX = 0;
  riposte = 0;
  brakeQueue = 0;
  chaseSpent = false;
  ledgeFatigue = 0;
  vaultUsed = false;
  get confirmedLight() {
    return (
      this.punch >= 0 &&
      this.connected &&
      this.combo < 3 &&
      this.flash >= 0 &&
      !slots.includes(this.action) &&
      !this.windup &&
      !this.smash
    );
  }
  // Spend guard to cut the recovery of a confirmed hit. Whiffs stay punishable.
  cutBack() {
    if (
      !this.confirmedLight ||
      this.stamina < 0.34 ||
      !this.free ||
      this.evade > 0 ||
      (!this.ground && this.dodged)
    )
      return;
    this.cancel();
    this.stamina -= 0.34;
    this.evade = 0.69;
    this.vx = -this.dir * [10.5, 6.4, 9.3, 7.5, 8.4][this.hero];
    if (!this.ground) {
      this.dodged = true;
      this.vy = Math.max(2, this.vy);
    }
    this.safe = 0.054;
    this.lock = 0.102;
    this.brake = 0.18;
    this.perform("plant", 0.17);
    this.sound("swing");
  }
  get routeInput() {
    return this.vertical > 0.55
      ? 1
      : this.vertical < -0.55
        ? 2
        : this.stick * this.dir > 0.52
          ? 3
          : 0;
  }
  queuedPower = 0;
  powerX = 0;
  powerY = 0;
  get cancelFrame() {
    const clipData = clip(this);
    return (clipData[0] + clipData[1] + [1, 3, 1, 2, 2][this.hero]) / 60;
  }
  // A successful light hit can branch into one directional skill.
  branch(x: number, y: number) {
    if (this.skillLock || this.guard || this.windup || this.storm >= 0) return;
    if (this.punch < 0) {
      this.direction(x, y);
      return;
    }
    if (
      !this.connected ||
      this.combo >= 3 ||
      slots.includes(this.action) ||
      this.punch < this.cancelFrame - 0.14
    )
      return;
    this.queuedPower = 0.15;
    this.powerX = x;
    this.powerY = y;
  }

  techWindow = 0;
  gripLock = 0;
  recovered = false;
  wallUsed = false;
  dodged = false;
  short = false;
  hopTime = 0;
  rollY = 0;
  cpuRelease = 0;
  techLock = 0;
  hitsStarted = 0;
  get edge() {
    if (this.neon) {
      const center = -0.54 * this.arenaWidth;
      return (
        center +
        (this.x < center ? -1 : 1) *
          Math.max(0, this.arenaWidth * 9.21 - Math.abs(this.z))
      );
    }
    return this.x < 0 ? -9.75 * this.arenaWidth : 8.67 * this.arenaWidth;
  }
  expedition = false;
  dropAllowed = true;
  get outside() {
    if (this.expedition) return false;
    if (this.neon)
      return (
        Math.abs(this.x + 0.54 * this.arenaWidth) + Math.abs(this.z) >
        9.21 * this.arenaWidth
      );
    return this.x < -9.75 * this.arenaWidth || this.x > 8.67 * this.arenaWidth;
  }
  climb(jump = false) {
    const dir = -Math.sign(this.x);
    this.x = this.edge + dir * 0.72;
    this.hang = 0;
    this.y = jump ? 0.06 : 0;
    this.vy = jump ? 15 : 0;
    this.ground = !jump;
    this.vx = dir * 4;
    this.safe = this.vaultUsed ? 0.062 : 0.23;
    if (jump && !this.vaultUsed && this.vertical > 0.56) {
      this.vaultUsed = true;
      this.vx = dir * 9.3;
      this.vy = 13;
      this.perform("ledgeVault", 0.34);
      this.safe = 0.135;
    }
    this.jumps = jump ? 1 : 0;
    this.gripLock = 0.54;
    this.dir = dir;
    this.sound("jump");
  }
  jumpHeld = false;
  ward = 0;
  wallX = 0;
  wallY = 0;
  lava = 0;
  lavaX = 0;
  lavaY = 0;
  burnCD = 0;
  blink = 0;
  fromX = 0;
  overheat = 0;
  get gauge() {
    switch (this.hero) {
      case 0:
        return this.element / 3;
      case 2:
        return 1 - this.element;
      case 3:
        return 1 - this.element / 5;
      default:
        return this.element;
    }
  }
  jumpDown() {
    this.jumpHeld = true;
    this.jump();
    this.queuedHop = this.jumpQueue > 0;
    if (this.buffer > 0) {
      this.short = false;
      this.hopTime = 0.158;
    }
  }
  jumpUp() {
    this.jumpHeld = false;
    if (this.hopTime && this.jumps <= 1) {
      this.short = true;
      if (this.vy > 0) this.vy = Math.min(this.vy, 9.3);
    }
  }
  recover() {
    if (
      !this.free ||
      this.ground ||
      this.recovered ||
      this.punch >= 0 ||
      this.guard
    )
      return;
    this.cancel();
    this.recovered = true;
    this.recovery = 0.43;
    this.dir = this.outside
      ? -Math.sign(this.x)
      : Math.sign(this.stick) || this.dir;
    const rescueSpeed = [14, 4.3, 7, 8.1, 10.6][this.hero];
    this.vx = this.dir * rescueSpeed;
    if (this.neon && this.outside) {
      const dx = -0.54 * this.arenaWidth - this.x;
      const length = Math.hypot(dx, this.z) || 1;
      this.vx = (rescueSpeed * dx) / length;
      this.vz = (-rescueSpeed * this.z) / length;
      this.dir = Math.sign(dx) || this.dir || 1;
    }
    this.vy = [13.8, 19, 16.7, 15.6, 14.7][this.hero];
    if (this.hero === 0) this.safe = Math.max(this.safe, 0.064);
    if (this.hero === 3 && !this.shelf) {
      this.shelf = 1.1;
      this.shelfZ = this.z;
      this.shelfX = this.x;
      this.shelfY = this.y - 0.12;
    }

    this.jumps = 2;
    this.sound("charge");
  }
  selectMove(dash: boolean) {
    if (this.revenge) return this.riposte > 0 ? "riposte" : "counter";
    if (this.aim > 0) return this.airborne ? "rise" : "upper";
    if (this.aim < 0) return this.vy < -4 ? "plunge" : "meteor";
    if (this.airborne && this.combo === 3) return "airEnd";
    if (this.airborne && this.stick * this.dir < -0.57) return "backAir";
    if (this.brake > 0.08 && this.combo === 1) return "pivot";
    if (!this.airborne && this.vertical < -0.6 && this.combo === 2)
      return "lowCross";
    if (this.airborne)
      return this.combo === 2
        ? "heel"
        : Math.abs(this.stick) > 0.52
          ? "dive"
          : "air";
    if (this.vertical < -0.6) return "sweep";
    if (dash) return "rush";
    if (this.combo === 3) return "finish";
    if (this.combo === 2) return "cross";
    return Math.abs(this.stick) > 0.55 ? "drive" : "jab";
  }
  lives = 3;
  boss = false;
  pressTime = -1;
  dashLock = 0;
  flickAt = -1;
  flickDir = 0;
  neutral = true;
  airborne = false;
  vertical = 0;
  dropping = false;
  perfect = 0;
  buffered = 0;
  skillLock = 0;
  grapple = 0;
  grabLock = 0;
  throwAxis = 0;
  airLift = false;
  relic = -1;
  relicTime = 0;
  baseSize = 1;
  get size() {
    return this.baseSize * (this.relic === 5 ? 1.32 : 1);
  }
  get mass() {
    return Math.sqrt(this.size) * [1, 1.14, 1, 0.98, 1][this.hero];
  }
  perform(label: string, duration: number) {
    this.performance = label;
    this.beat = this.span = duration;
  }
  cargoAction?: (grab: boolean) => boolean;
  grab() {
    if (this.cargoAction?.(true)) return;
    const b = this.rival;
    if (this.grabLock || !this.free || this.punch >= 0 || !this.ground) return;
    this.release();
    this.grabLock = 1.15;
    this.faceTarget();
    if (
      b.safe ||
      b.roll ||
      b.hang ||
      b.storm >= 0 ||
      b.grapple ||
      (b.performance === "caught" && b.beat > 0) ||
      Math.hypot(b.x - this.x, b.z - this.z) > 4.1 ||
      Math.abs(this.y - b.y) > 1.37
    ) {
      this.lock = 0.29;
      this.perform("liftGrab", 0.29);
      this.sound("swing");
      return;
    }
    this.cancel();
    b.cancel();
    this.grapple = this.hero === 1 ? 0.8 : 0.46;
    this.throwAxis = 0;
    this.lock = this.hero === 1 ? 1.01 : 0.67;
    b.lock = 0.53;
    this.vx = this.vy = b.vx = b.vy = 0;
    this.perform("liftGrab", this.grapple);
    b.perform("caught", this.grapple);
    this.sound("block");
  }
  direction(horizontal: number, vertical: number) {
    if (
      !this.free ||
      this.guard ||
      this.skillLock ||
      this.punch >= 0 ||
      this.windup
    )
      return;
    const sign = this.rival.x >= this.x ? 1 : -1;
    const i =
      Math.abs(vertical) > Math.abs(horizontal)
        ? vertical > 0
          ? 1
          : 2
        : sign * horizontal > 0
          ? 0
          : 3;
    if (i === 1 && !this.ground && this.airLift) return;
    this.strike();
    this.confirmed = 0;
    this.route = -1;
    this.precision = false;
    this.action = ["surge", "vault", "quake", "reversal"][i];
    this.combo = 1;
    this.queued = false;
    this.plasma = 0;
    this.skillLock = [1.04, 1.46, 1.18, 1.29, 1.26][this.hero];
    this.aim = 0;
    this.connected = false;
    this.dash = 0.137;
    if (i === 1) {
      this.airLift = true;
      this.ground = false;
      this.vy = [10, 8, 14, 9, 11][this.hero];
      this.vx = this.dir * 4;
    } else if (i === 2) {
      this.vx = 0;
      if (!this.ground) this.vy = -19;
    } else if (i === 3) {
      this.vx = -this.dir * 4;
      this.safe = 0.093;
    } else this.vx = this.dir * [14, 8, 10, 7, 12][this.hero];
    if (this.hero === 2 && i === 2 && !this.ground) {
      this.vx = this.dir * 6;
      this.orbit = 0.32;
    }
    if (this.hero === 1 && i === 0 && this.element >= 0.52) this.armor = 0.155;
    if (this.arenaWidth > 1) {
      if (this.hero === 0 && i === 0 && this.element >= 2 && this.ground) {
        this.element -= 2;
        this.relay = 0.44;
        this.skillLock = 0.32;
        this.signature();
      } else if (
        this.hero === 1 &&
        i === 2 &&
        this.element >= 0.75 &&
        this.ground
      ) {
        this.element -= 0.75;
        this.rage = 1.85;
        this.armor = 0.34;
        this.signature();
      } else if (
        this.hero === 2 &&
        i === 2 &&
        !this.ground &&
        this.element <= 0.7
      ) {
        this.element += 0.3;
        this.vx = this.dir * 10;
        this.vy = -22;
        this.signature();
      } else if (this.hero === 3 && i === 3 && this.shelf > 0) {
        this.wallZ = this.z;
        this.wallX = this.shelfX;
        this.wallY = this.shelfY;
        this.ward = Math.min(1.6, this.shelf + 0.26);
        this.shelf = 0;
        this.signature();
      } else if (this.hero === 4 && i === 3 && this.overheat > 0) {
        this.overheat = 0;
        this.element = 0.25;
        this.lavaZ = this.z;
        this.lavaX = this.x;
        this.lavaY = this.y;
        this.lava = 1.38;
        this.vx = -this.dir * 11;
        this.signature();
      }
    }
    this.field = undefined;
    this.sound("signature");
    this.sound("charge");
  }
  earn(points: number) {
    this.cd = Math.max(0, this.cd - (this.style.cd * points) / 100);
    if (this.cd < 0.00001) this.cd = 0;
  }
  dropCounter = 0;
  press() {
    if (this.cargoAction?.(this.guard)) return;
    if (
      (this.hang && this.vertical < -0.6) ||
      (this.dropCounter > 0 && this.free && this.punch < 0)
    ) {
      this.hang = 0;
      this.dropCounter = 0;
      this.gripLock = 0.48;
      this.ground = false;
      this.vy = 8.4;
      this.vx = -Math.sign(this.x) * 5;
      this.strike();
      this.action = "backAir";
      this.aim = 0;
      this.safe = 0.052;
      return;
    }
    if (this.hang) {
      this.climb();
      this.strike();
      this.action = "ledgeHit";
      this.safe = 0.1;
      return;
    }
    if (!this.free) {
      if (this.lock < 0.135 && this.roll < 0.135) this.buffered = 0.15;
      return;
    }
    if (this.guard && !this.counter) {
      this.grab();
      return;
    }
    this.strike();
    this.pressTime = 0;
  }
  unpress(fire = true) {
    const amount = this.windup;
    this.windup = 0;
    this.pressTime = -1;
    if (fire && amount > 0 && this.free) {
      this.strike();
      this.smash = amount;
      this.action =
        this.vertical < -0.6 ? "crush" : amount >= 0.94 ? "burst" : "smash";
      this.combo = 3;
      this.vx = this.dir * (4 + amount * 5);
    }
  }
  flick(axis: number) {
    if (
      this.hero === 0 &&
      this.relay > 0 &&
      this.element >= 1 &&
      this.neutral &&
      Math.abs(axis) > 0.8 &&
      this.free &&
      !this.guard &&
      this.punch < 0 &&
      axis * (this.rival.x - this.x) > 0 &&
      Math.abs(this.rival.x - this.x) < 5
    ) {
      this.neutral = false;
      this.fromX = this.x;
      this.x = clamp(
        this.rival.x + Math.sign(axis) * 2.84,
        ...(this.expedition
          ? this.bounds
          : ([-9.6 * this.arenaWidth, 8.5 * this.arenaWidth] as [
              number,
              number,
            ])),
      );
      this.element--;
      this.relay = this.element ? 0.25 : 0;
      this.blink = 0.2;
      this.dashLock = 0.66;
      this.safe = 0.054;
      this.vx = 0;
      this.faceTarget();
      this.sound("blink");
      return;
    }
    if (Math.abs(axis) < 0.28) this.neutral = true;
    if (!this.neutral || Math.abs(axis) < 0.84) return;
    this.neutral = false;
    const dir = Math.sign(axis);
    if (
      this.free &&
      !this.dashLock &&
      !this.guard &&
      this.punch < 0 &&
      !this.windup &&
      this.flickDir === dir &&
      this.t - this.flickAt < 0.27
    ) {
      if (
        !this.hero &&
        this.element > 0 &&
        axis * (this.rival.x - this.x) > 0 &&
        Math.abs(this.rival.x - this.x) < 4.8
      ) {
        this.fromX = this.x;
        this.x = clamp(
          this.rival.x + dir * 2.99,
          ...(this.expedition
            ? this.bounds
            : ([-9.68 * this.arenaWidth, 8.59 * this.arenaWidth] as [
                number,
                number,
              ])),
        );
        this.blink = 0.22;
        this.safe = Math.max(this.safe, 0.115);
        this.dashLock = 0.65;
        this.element--;
        this.relay = this.element ? 0.36 : 0;
        this.vx = 0;
        this.faceTarget();
        this.sound("blink");
        return;
      }
      this.dash = 0.132;
      this.dashLock = 0.46;
      this.vx = dir * this.style.speed * 1.94;
      this.dir = dir;
      this.sound("swing");
      this.flickAt = -1;
    } else {
      this.flickAt = this.t;
      this.flickDir = dir;
    }
  }
  percent = 0;
  lock = 0;
  safe = 0;
  chain = 0;
  queued = false;
  held = false;
  guardTime = 0;
  stamina = 1;
  evade = 0;
  rollDir = 1;
  revenge = false;
  blockSpark = 0;
  rival!: Fighter;
  constructor(id: number, side: number) {
    super();
    this.hero = id;
    this.agility = [1.22, 0.84, 1.01, 0.94, 1.07][id];
    this.drift = [1.13, 0.75, 1.52, 0.92, 1.04][id];
    this.cd = this.style.cd;
    this.dir = this.face = side;
    this.x = -side * 2.01;
  }
  get style() {
    return styles[this.hero];
  }
  get free() {
    return (
      this.lives > 0 &&
      !this.tech &&
      !this.recovery &&
      !this.hang &&
      this.lock <= 0 &&
      this.roll <= 0 &&
      this.storm < 0 &&
      this.ice <= 0
    );
  }
  adjustLaunch(axis: number) {
    const x = this.launchPending ? this.launchX : this.vx,
      y = this.launchPending ? this.launchY : this.vy;
    const theta =
      clamp(
        (-axis * y + this.vertical * x) / Math.max(19, Math.hypot(x, y)),
        -1,
        1,
      ) * 0.25;
    this.vx = x * Math.cos(theta) - y * Math.sin(theta);
    this.vy = x * Math.sin(theta) + y * Math.cos(theta);
    this.deflect = theta;
  }
  faceTarget() {
    this.dir = this.rival.x >= this.x ? 1 : -1;
  }
  override jump() {
    if (this.wallSprint && this.free) {
      this.wallSprint = 0;
      this.vx = this.wallNormal * 10;
      this.vy = 15.3;
      this.gripLock = 0.32;
      this.perform("takeoff", 0.18);
      this.sound("jump");
      return;
    }
    if (this.throwLink && this.free && this.stamina >= 0.22) {
      this.throwLink = 0;
      this.stamina -= 0.22;
      this.vy = [15, 13, 17, 14, 14][this.hero];
      this.vx = clamp((this.rival.x - this.x) * 2, -10, 10);
      this.ground = false;
      this.jumps = Math.max(1, this.jumps);
      this.perform("follow", 0.22);
      this.sound("jump");
      return;
    }
    if (
      this.free &&
      this.confirmedLight &&
      !this.ground &&
      !this.chaseSpent &&
      this.jumps < 2 &&
      this.stamina >= 0.21
    ) {
      if (this.punch < this.cancelFrame) {
        this.jumpQueue = 0.18;
        return;
      }
      this.cancel();
      this.chaseSpent = true;
      this.jumps = 2;
      this.stamina -= 0.21;
      this.vy = clamp(this.rival.vy + 3.6 + this.vertical * 1.9, 6.2, 12.8);
      this.vx =
        this.dir *
        clamp(
          Math.abs(this.x - this.rival.x) * 2.6 + this.stick * this.dir * 2.1,
          4,
          [11, 7, 12, 8, 9][this.hero],
        );
      this.chain = 0.32;
      this.perform("follow", 0.25);
      this.sound("jump");
      return;
    }
    if (
      this.pursuit &&
      this.free &&
      this.connected &&
      this.punch >= 0 &&
      this.punch < this.cancelFrame
    ) {
      this.jumpQueue = 0.21;
      return;
    }
    if (
      this.free &&
      this.pursuit &&
      this.connected &&
      this.punch >= 0 &&
      this.punch >= this.cancelFrame
    ) {
      this.pursuit = 0;
      this.punch = -1;
      this.chain = 0;
      this.vx = this.dir * 9.8;
      this.vy = 11;
      this.ground = false;
      this.jumps = Math.max(1, this.jumps);
      this.sound("jump");
      return;
    }
    if (!this.free && this.lock > 0 && this.lock < 0.13) {
      this.jumpQueue = 0.15;
      return;
    }
    if (
      this.free &&
      this.punch >= 0 &&
      this.connected &&
      this.combo < 3 &&
      !this.airborne &&
      this.punch < this.cancelFrame
    ) {
      this.jumpQueue = 0.14;
      return;
    }
    if (this.free && this.dash) {
      this.vx = clamp(this.vx, -12, 12);
      this.dash = 0;
    }
    if (
      this.free &&
      this.punch >= 0 &&
      this.punch >= this.cancelFrame &&
      this.connected &&
      this.combo < 3 &&
      !this.airborne
    ) {
      this.punch = -1;
      this.queued = false;
      this.chain = 0.36;
      this.pressTime = -1;
    }
    if (this.hang) {
      this.climb(true);
      return;
    }
    if (!this.free || this.guard) return;
    if (
      this.outside &&
      this.y < -0.12 &&
      this.y > -2.9 &&
      Math.abs(this.edge - this.x) < 1.04 &&
      !this.wallUsed
    ) {
      this.wallUsed = true;
      this.kickoff = 0.28;
      this.vy = 15;
      this.vx = Math.sign(this.x) * 5;
      this.gripLock = 0.24;
      this.sound("jump");
      return;
    }
    if (
      !this.ground &&
      this.hero === 2 &&
      this.jumps >= 2 &&
      !this.third &&
      !this.recovered &&
      this.element <= 0.68 &&
      this.punch < 0
    ) {
      this.third = true;
      this.element += 0.32;
      this.orbit = 0.36;
      this.vy = 12.8;
      this.vx = clamp(this.stick * 8.6 + 0.32 * this.vx, -10, 10);
      this.coyote = 0;
      this.short = false;
      this.sound("jump");
      return;
    }
    if (!this.ground && this.coyote <= 0 && this.jumps >= 2) {
      this.recover();
      return;
    }
    super.jump();
  }
  override strike() {
    if (!this.free) return;
    if (
      this.punch > 0.19 &&
      this.connected &&
      (this.action === "upper" || this.action === "vault") &&
      !this.ground
    ) {
      this.punch = -1;
      this.queued = false;
      this.chain = 0.24;
    }
    if (this.punch >= 0) {
      if (this.punch > 0.048 && this.combo < 3 && !this.queued) {
        this.queued = true;
        this.bufferedRoute = this.routeInput;
        this.bufferedPrecision =
          this.connected &&
          this.confirmed === this.combo &&
          this.flash >= 0 &&
          this.flash < 0.065;
        this.bufferReturn =
          this.hero < 2 &&
          this.combo === 2 &&
          this.bufferedPrecision &&
          this.stick * this.dir < -0.58;
      }
      return;
    }
    if (this.guard && this.counter <= 0) return;
    this.beat = 0;
    const rush = this.dash > 0;
    this.dash = this.smash = 0;
    this.airborne = !this.ground;
    this.aim =
      this.vertical > 0.6 ? 1 : this.airborne && this.vertical < -0.6 ? -1 : 0;
    this.revenge = this.counter > 0;
    this.counter = 0;
    this.guard = this.held = false;
    this.kickoff = 0;
    this.launched = false;
    this.combo = this.revenge
      ? 3
      : this.chain > 0 && this.combo < 3
        ? this.combo + 1
        : 1;
    this.faceTarget();
    this.sweet = false;
    this.hitsStarted++;
    this.action = this.selectMove(rush);
    if (this.action === "riposte") {
      this.riposte = 0;
      this.vx = this.dir * [8, 5, 7, 6, 7][this.hero];
      this.dash = 0.071;
    }
    const input =
      this.bufferedRoute >= 0 ? this.bufferedRoute : this.routeInput;
    this.returnHit = this.bufferReturn && this.combo === 3;
    this.bufferReturn = false;
    this.precision = this.bufferedPrecision;
    this.bufferedRoute = -1;
    this.bufferedPrecision = false;
    if (this.combo === 2 && this.confirmed === 1 && !this.airborne) {
      this.route = input;
      this.action = middle[input];
      this.aim = input === 1 ? 1 : 0;
    } else if (
      this.combo === 3 &&
      !this.revenge &&
      this.route >= 0 &&
      this.confirmed === 2
    ) {
      this.action = closes[this.route];
      this.aim = 0;
    } else {
      this.route = -1;
      this.confirmed = 0;
      this.precision = false;
    }
    this.punch = 0;
    this.connected = false;
    this.sound("swing");
  }
  override special() {
    if (!this.ground && this.vertical > 0.6) {
      this.recover();
      return;
    }
    if (
      this.cd > 0 ||
      this.windup > 0 ||
      !this.free ||
      this.punch >= 0 ||
      this.guard ||
      this.rival.storm >= 0
    )
      return;
    this.faceTarget();
    this.unpress(false);
    this.dash = 0;
    this.storm = 0;
    this.combo = 0;
    this.connected = false;
    this.cd = this.style.cd;
    this.sound("charge");
  }
  defend(axis: number) {
    // Allow a deliberate forward guard tap during the remaining active frames.
    if (
      this.arenaWidth > 1 &&
      this.confirmedLight &&
      !this.chaseSpent &&
      this.free &&
      axis * this.dir > 0.58 &&
      this.punch < this.cancelFrame &&
      this.stamina >= 0.38
    ) {
      this.advanceQueue = Math.min(0.21, this.cancelFrame - this.punch + 0.04);
      this.brakeQueue = this.jumpQueue = this.queuedPower = 0;
      return;
    }
    // Volt can spend a spark on a single forward chase after a direct finisher.
    if (
      this.hero === 0 &&
      this.sweet &&
      this.connected &&
      this.combo === 3 &&
      this.punch >= this.cancelFrame &&
      this.punch >= 0 &&
      this.pursuit > 0 &&
      this.free &&
      this.element >= 1 &&
      axis * this.dir > 0.58 &&
      !this.chaseSpent
    ) {
      this.cancel();
      this.chaseSpent = true;
      this.element -= 1;
      this.vx = this.dir * 18;
      this.dash = 0.14;
      this.perform("burstStart", 0.2);
      this.sound("blink");
      return;
    }
    if (
      this.confirmedLight &&
      axis * this.dir < -0.56 &&
      this.free &&
      this.stamina >= 0.34
    ) {
      if (this.punch < this.cancelFrame) this.brakeQueue = 0.16;
      else this.cutBack();
      return;
    }
    if (
      this.arenaWidth > 1 &&
      this.free &&
      this.confirmedLight &&
      this.punch >= this.cancelFrame &&
      axis * this.dir > 0.58 &&
      this.stamina >= 0.38 &&
      !this.chaseSpent
    ) {
      this.cancel();
      this.chaseSpent = true;
      this.stamina -= 0.38;
      this.vx = this.dir * [16, 10, 13, 9, 12][this.hero];
      this.dash = 0.105;
      this.safe = 0.054;
      if (this.hero === 0 && this.element >= 1) {
        // Convert one spark into a rising pursuit or a fast horizontal cut.
        this.element--;
        this.vx = this.dir * 19;
        this.blink = 0.14;
        this.fromX = this.x;
        if (this.vertical > 0.55 && this.ground) {
          this.ground = false;
          this.jumps = 1;
          this.coyote = 0;
          this.vy = 10.4;
        }
        this.sound("blink");
      } else if (this.hero === 1 && this.ground && this.element >= 0.25) {
        // A planted step can absorb one light hit. Armor pays rage on contact.
        this.safe = 0;
        this.armor = 0.18;
        this.dash = 0.14;
        this.vx = this.dir * 8.6;
      } else if (this.hero === 2 && !this.ground && this.element <= 0.78) {
        // Bank out of a confirmed aerial without resetting the jump count.
        this.element += 0.22;
        this.orbit = 0.36;
        this.vy = this.vertical < -0.5 ? -10 : 9;
        this.vx = this.dir * 12;
        this.sound("jump");
      } else if (this.hero === 3 && !this.shelf && this.element <= 0) {
        this.shelf = 1.48;
        this.shelfZ = this.z;
        this.shelfX = this.x + this.dir * 1.57;
        this.shelfY = this.y - 0.14;
        this.element = 3;
        this.sound("wall");
      } else if (
        this.hero === 4 &&
        this.element >= 0.35 &&
        !this.overheat &&
        this.ground
      ) {
        this.element -= 0.35;
        this.lava = 1.14;
        this.lavaZ = this.z;
        this.lavaX = this.x;
        this.lavaY = this.y;
        this.vx = this.dir * 16;
        this.sound("heavy");
      }
      this.chain = 0.28;
      this.perform("burstStart", 0.16);
      return;
    }
    if (this.hang) {
      if (axis * Math.sign(this.x) > 0.58 && !this.vaultUsed) {
        // Push away from the wall to bait a ledge attack. Re-grabs stay fatigued.
        this.vaultUsed = true;
        this.hang = 0;
        this.gripLock = 0.5;
        this.vx = Math.sign(axis) * 6;
        this.vy = 11;
        this.safe = 0.082;
        this.jumps = Math.max(1, this.jumps);
        this.perform("edgeKick", 0.29);
        this.sound("jump");
        return;
      }
      this.climb();
      this.roll = 0.32;
      this.rollDir = this.dir;
      this.rollY = 0;
      this.evade = 0.66;
      this.vy = 0;
      this.safe = 0.15;
      return;
    }
    // Once per airtime: spend shield to slip out of a follow-up near the end of stun.
    if (
      !this.ground &&
      !this.launched &&
      !this.escaped &&
      this.hurt &&
      this.lock > 0 &&
      this.lock <= 0.082 &&
      this.stamina >= 0.52 &&
      !this.ice &&
      Math.abs(axis) > 0.58 &&
      this.rival.combo === 2 &&
      !this.rival.grapple
    ) {
      this.escaped = true;
      this.stamina -= 0.52;
      this.lock = this.hurt = this.beat = 0;
      this.safe = 0.092;
      this.evade = 0.54;
      this.vx = Math.sign(axis) * (this.vertical < -0.55 ? 6 : 9);
      this.vy = this.vertical < -0.55 ? -6 : this.vertical > 0.55 ? 6.8 : 4.1;
      this.perform("airDodge", 0.25);
      this.sound("swing");
      return;
    }
    if (!this.ground && this.launched && this.vy < 0 && !this.techLock) {
      this.techWindow = 0.148;
      this.techLock = 0.56;
      return;
    }
    if (!this.free || this.punch >= 0 || this.guard || this.stamina < 0.14)
      return;
    this.unpress(false);
    this.dash = 0;
    if (
      this.hero === 3 &&
      this.ground &&
      this.vertical < -0.56 &&
      !this.element
    ) {
      this.faceTarget();
      this.wallZ = this.z;
      this.wallX = this.x + this.dir * 1.65;
      this.wallY = this.y;
      this.ward = 2.25;
      this.element = 5;
      this.sound("wall");
      return;
    }
    if (!this.ground && (this.dodged || this.evade)) return;
    const planar =
      this.neon && this.ground && Math.hypot(axis, this.vertical) > 0.42;
    if ((!this.ground || Math.abs(axis) > 0.3 || planar) && this.evade <= 0) {
      this.airRoll = !this.ground;
      if (this.airRoll) this.dodged = true;
      this.roll = 0.32;
      this.evade = 0.87;
      const x = Math.abs(axis) > 0.3 ? Math.sign(axis) : 0,
        y = Math.abs(this.vertical) > 0.38 ? Math.sign(this.vertical) : 0;
      const len = this.airRoll ? Math.hypot(x, y) || 1 : 1;
      const speed = Math.hypot(axis, this.vertical) || 1;
      this.rollDir = planar ? axis / speed : x / len;
      this.rollY = planar ? this.vertical / speed : y / len;
      this.guard = this.held = false;
      this.sound("swing");
    } else {
      this.faceTarget();
      this.held = this.guard = true;
      this.guardTime = 0;
    }
  }
  breakGuard() {
    this.release();
    this.stamina = this.riposte = this.counter = 0;
    this.stagger = this.lock = 0.53;
    this.perform("shieldBreak", 0.42);
    this.hurt = 0.32;
    this.sound("break");
  }
  release() {
    this.held = this.guard = false;
  }
  cancel() {
    this.brakeQueue = this.riposte = 0;
    this.confirmed = 0;
    this.route = this.bufferedRoute = -1;
    this.returnHit = this.bufferReturn = false;
    this.precision = this.bufferedPrecision = false;
    this.launchPending = false;
    this.dropCounter = this.pursuit = 0;
    this.orbit = this.relay = this.plasma = this.armor = 0;
    this.chargeHeld = false;
    this.queuedPower = this.grapple = this.beat = this.jumpQueue = 0;
    this.unpress(false);
    this.cpuRelease = 0;
    this.dash = this.smash = this.perfect = this.buffered = 0;
    this.recovery =
      this.tech =
      this.hang =
      this.techWindow =
      this.kickoff =
      this.hopTime =
        0;
    this.queuedHop = false;
    this.advanceQueue = 0;
    this.short = false;
    this.punch = -1;
    this.queued = false;
    this.release();
    this.chain = this.counter = this.buffer = 0;
  }
  advance(axis: number, d: number) {
    // Preserve launch velocity and reaction frames until the ice breaks.
    const frozen = this.ice > 0;
    this.stick = axis;
    this.t += d;
    for (const k of [
      "dust",
      "slip",
      "shelf",
      "jumpQueue",
      "armor",
      "signatureTime",
      "orbit",
      "burstTime",
      "relay",
      "shard",
      "breakIce",
      "queuedPower",
      "scar",
      "riposte",
      "ledgeFatigue",
      "gateLock",
      "wallSprint",
      "throwLink",
      "brakeQueue",
      "advanceQueue",
      "dropCounter",
      "markTime",
      "pursuit",
      "skillLock",
      "beat",
      "grabLock",
      "ward",
      "lava",
      "burnCD",
      "blink",
      "overheat",
      "techLock",
      "brake",
      "gripLock",
      "techWindow",
      "recovery",
      "hopTime",
      "kickoff",
      "tech",
      "dash",
      "dashLock",
      "perfect",
      "stagger",
      "buffered",
      "safe",
      "land",
      "lock",
      "chain",
      "evade",
      "roll",
      "counter",
      "hurt",
      "ice",
      "blockSpark",
      "rage",
    ] as const)
      if (!frozen || !["lock", "hurt", "beat", "techWindow"].includes(k))
        this[k] = Math.max(0, this[k] - d);
    if (
      this.hero === 4 &&
      this.action === "reversal" &&
      this.dash &&
      this.lava > 0
    )
      this.lavaZ = this.z;
    this.lavaX = this.x + this.dir * 1.24;
    if (this.hero === 2) {
      if (this.ground) this.element = Math.max(0, this.element - d * 1.52);
      this.gliding =
        !this.ground &&
        this.vy < 0 &&
        this.element < 1 &&
        this.jumpHeld &&
        this.free &&
        this.vertical > -0.45;
      if (this.gliding) {
        this.element = Math.min(1, this.element + d / 1.58);
        this.vy = Math.max(-2.15, this.vy);
      }
    }
    if (this.hero === 3) this.element = Math.max(0, this.element - d);
    if (this.hero === 4) {
      if (this.overheat) this.element = Math.max(0, this.element - d / 1.52);
      else if (this.punch < 0)
        this.element = Math.max(0, this.element - d * 0.051);
    }
    if (this.hang > 0) {
      this.hang -= d;
      if (this.hang <= 0 || this.vertical < -0.6) {
        this.hang = 0;
        if (this.vertical < -0.6) this.dropCounter = 0.14;
        this.gripLock = 0.55;
        this.vy = -3;
      } else if (this.hang < 1.04 && axis * Math.sign(this.x) < -0.38)
        this.climb();
      return;
    }
    if (this.ground) {
      if (!this.gripLock) {
        this.ledgeFatigue = 0;
        this.vaultUsed = false;
      }
      this.chaseSpent = false;
      this.third = false;
      this.recovered = this.wallUsed = this.dodged = false;
      if (this.free && axis * this.vx < -3 && !this.dash) this.brake = 0.2;
    }
    if (this.vertical > -0.35) this.dropping = false;
    if (
      this.free &&
      !this.neon &&
      this.vertical < -0.77 &&
      !this.dropping &&
      !this.guard &&
      this.punch < 0
    ) {
      if (this.ground && this.dropAllowed && this.y > 0.1) {
        this.ground = false;
        this.coyote = 0;
        this.y -= 0.04;
        this.vy = -5;
        this.dropping = true;
      } else if (!this.ground && this.vy <= 0) {
        this.vy = Math.min(this.vy, -[18.2, 20, 16.4, 17.2, 19][this.hero]);
        this.dropping = true;
      }
    }
    if (
      this.advanceQueue &&
      this.confirmedLight &&
      this.punch >= this.cancelFrame
    ) {
      this.advanceQueue = 0;
      this.defend(this.dir);
    }
    if (this.brakeQueue && this.punch >= this.cancelFrame) this.cutBack();
    this.flick(axis);
    this.fatigue = smooth((this.percent - 65) / 68);
    if (
      this.jumpQueue &&
      this.free &&
      (this.punch < 0 || this.punch >= this.cancelFrame)
    ) {
      this.jumpQueue = 0;
      const touch = this.queuedHop;
      this.queuedHop = false;
      this.jump();
      if (touch && this.buffer > 0) {
        this.hopTime = 0.158;
        this.short = !this.jumpHeld;
      }
    }
    if (
      this.queuedPower &&
      this.free &&
      this.punch >= 0 &&
      this.connected &&
      this.punch >= this.cancelFrame &&
      !this.skillLock
    ) {
      this.queuedPower = 0;
      this.punch = -1;
      this.queued = false;
      this.pressTime = -1;
      this.chain = 0;
      this.direction(this.powerX, this.powerY);
    }
    if (this.buffered && this.free) {
      this.buffered = 0;
      this.strike();
    }
    if (this.pressTime >= 0) {
      this.pressTime += d;
      if (this.pressTime > 0.29 && this.punch < 0 && this.free) {
        if (!this.windup) {
          this.faceTarget();
          this.sound("charge");
        }
        this.windup = Math.min(1, this.windup + d * 1.5);
      }
    }
    if (this.flash >= 0) this.flash = this.flash > 0.37 ? -1 : this.flash + d;
    if (this.guard) {
      this.guardTime += d;
      this.stamina -= 0.34 * d;
      if (!this.held || this.stamina <= 0) {
        this.release();
        if (this.stamina <= 0) {
          this.breakGuard();
        }
      }
    } else this.stamina = Math.min(1, this.stamina + d * 0.29);
    if (this.storm >= 0) {
      this.storm += d;
      if (this.hero === 4 && this.storm > 0.33 && this.storm < 0.68) {
        const gap = (this.rival.x - this.x) * this.dir;
        this.x += this.dir * clamp(gap - 2.92, 0, d * 17);
      }
      if (this.storm > 1.41) this.storm = -1;
    }
    if (this.punch >= 0) {
      if (this.punch < 0.067 && this.combo > 1) {
        const gap = (this.rival.x - this.x) * this.dir;
        this.x += this.dir * clamp(gap - 3.46, 0, d * 10);
      }
      const motion = clip(this);
      if (
        this.hero === 4 &&
        this.ground &&
        !this.overheat &&
        (this.action === "sweep" || this.smash > 0.5) &&
        this.punch * 60 < motion[0] &&
        (this.punch + d) * 60 >= motion[0]
      ) {
        this.lava = 2.5;
        this.lavaZ = this.z;
        this.lavaX = this.x + this.dir * 2.32;
        this.lavaY = this.y;
        this.sound("lava");
      }
      const before = this.punch;
      const holding =
        this.hero === 4 &&
        this.action === "surge" &&
        this.chargeHeld &&
        this.punch >= (motion[0] - 2) / 60 &&
        this.punch < motion[0] / 60 &&
        !this.overheat &&
        this.plasma < 1;
      if (holding) {
        this.plasma = clamp(this.plasma + d / 0.59);
        this.vx *= Math.exp(-18 * d);
      } else
        this.punch += d * (this.overheat ? 0.78 : this.relic === 1 ? 1.42 : 1);
      const slot = slots.indexOf(this.action);
      if (
        slot >= 0 &&
        before * 60 < motion[0] - 1e-5 &&
        this.punch * 60 >= motion[0] - 1e-5
      )
        emit(this, slot);
      if (
        (this.queued &&
          this.confirmed === this.combo &&
          this.connected &&
          this.punch >= this.cancelFrame + (this.precision ? 0.025 : 0.048)) ||
        (this.queued &&
          (this.action === "upper" || this.action === "vault") &&
          this.connected &&
          this.punch > 0.19) ||
        this.punch >= (motion ? (motion[2].length - 1) / 60 : 0.264)
      ) {
        this.punch = -1;
        this.smash = 0;
        this.chain = this.connected ? 0.37 : 0;
        if (this.queued) {
          this.queued = false;
          this.strike();
        }
      }
    }
    if (
      this.performance === "tauntLoop" &&
      this.free &&
      (axis || this.buffer || this.guard)
    )
      this.beat = 0;
    if (this.ice > 0) return;
    if (this.lock > 0 && !this.ground) {
      this.vx += axis * d * 10;
      this.vy += this.vertical * d * 7;
    }
    const input = axis;
    if (this.ground) {
      this.airTurn = false;
      this.wallSprint = 0;
    }
    if (this.arenaWidth > 1 && !this.ground && this.free && this.punch < 0) {
      if (
        !this.wallUsed &&
        this.outside &&
        this.y < 0 &&
        this.y > -2.94 &&
        Math.abs(this.edge - this.x) < 1.22 &&
        this.vertical > 0.56 &&
        this.stamina > 0.22
      ) {
        this.wallUsed = true;
        this.wallSprint = 0.36;
        this.wallNormal = -Math.sign(this.x);
        this.stamina -= 0.22;
        this.perform("wallRun", 0.36);
        this.sound("jump");
      }
      if (this.wallSprint) {
        this.vx = this.wallNormal * (this.y > 0 ? 8 : 1.2);
        this.vy = 11;
        this.gripLock = 0.2;
      } else if (
        !this.airTurn &&
        input * this.vx < -4.6 &&
        this.stamina > 0.16 &&
        !this.dash
      ) {
        this.airTurn = true;
        this.stamina -= 0.16;
        this.vx = input * [9, 6, 11, 7, 8][this.hero];
        this.perform("pivotStop", 0.16);
      }
    }
    if (this.roll && this.airRoll) {
      if (this.roll > 0.225 && Math.abs(input) > 0.45) {
        const len = Math.hypot(input, this.vertical) || 1;
        this.rollDir = input / len;
        this.rollY = this.vertical / len;
      }
      this.vy = this.rollY * 11 * (this.roll > 0.15 ? 1 : 0.55);
    }
    if (this.recovery) {
      axis = 0;
      this.vx *= 1 - d * [3.6, 1.9, 1.3, 2.6, 2.3][this.hero];
      this.vx += input * d * [6, 4, 19, 11, 9][this.hero];
      if (this.hero === 2 && this.jumpHeld) this.vy += d * 6;
      if (this.hero === 4 && this.recovery < 0.27 && this.recovery >= 0.27 - d)
        this.vy += 3.6;
    }
    if (
      !this.ground &&
      this.airborne &&
      this.punch >= 0 &&
      this.free &&
      !this.dash &&
      Math.abs(input) > 0.1
    ) {
      const rate =
        [19, 10, 26, 14, 18][this.hero] * (this.vx * input < 0 ? 1.23 : 1);
      this.vx += clamp(input * this.style.speed - this.vx, -rate * d, rate * d);
    }
    if (this.tech) axis = 0;
    if (this.windup || this.dash) axis = 0;
    if (this.roll > 0)
      this.vx =
        this.rollDir *
        (this.airRoll ? 14 : [16, 12.1, 14.4, 13, 13.8][this.hero]) *
        (this.roll < 0.065 ? 0.7 : 1);
    if (this.guard || this.punch >= 0 || this.storm >= 0 || this.lock > 0)
      axis = 0;
    if (
      !axis &&
      this.lock <= 0 &&
      this.roll <= 0 &&
      this.storm < 0 &&
      this.punch < 0 &&
      !this.dash &&
      !this.windup &&
      !this.recovery
    )
      this.faceTarget();
    this.face += (this.dir - this.face) * Math.min(1, 12 * d);
    const oldVy = this.vy,
      wasGround = this.ground;
    const shelf = this.shelf ? this : this.rival.shelf ? this.rival : null;
    this.surfaces =
      shelf && Math.abs(shelf.shelfZ - this.z) < 1.83
        ? [
            ...this.terrain,
            [shelf.shelfX - 1.83, shelf.shelfX + 1.83, shelf.shelfY],
          ].sort((a, b) => b[2] - a[2])
        : this.terrain;
    // A cast can hover, but a platform that fell during the cast no longer supports a jump.
    if (
      this.storm >= 0 &&
      this.ground &&
      !this.surfaces.some(
        ([left, right, y]) =>
          this.x >= left && this.x <= right && Math.abs(y - this.y) < 0.005,
      )
    ) {
      this.ground = false;
      this.jumps = Math.max(1, this.jumps);
      this.coyote = 0;
    }
    // A committed run charges one cell per 7.5 units. No credit for sliding or knockback.
    if (
      this.hero === 0 &&
      this.element < 3 &&
      this.ground &&
      this.free &&
      (this.neon ? axis * this.vx - this.vertical * this.vz : axis * this.vx) >
        5
    ) {
      this.runCharge +=
        (this.neon ? Math.hypot(this.vx, this.vz) : Math.abs(this.vx)) * d;
      if (this.runCharge >= 7.5) {
        this.runCharge -= 7.5;
        this.element = Math.min(3, this.element + 1);
      }
    }
    // Different air control at the apex. Never alter forced knockback.
    if (
      !this.ground &&
      this.free &&
      !this.dash &&
      !this.guard &&
      this.punch < 0 &&
      Math.abs(this.vy) < 4.2
    )
      this.vx +=
        clamp(axis * this.style.speed - this.vx, -1, 1) *
        d *
        [19, 5, 27, 11, 14][this.hero];
    if (this.gliding && axis * this.vx < 0) this.vx += axis * 44 * d;
    this.move(
      axis,
      d,
      this.style.speed * this.stride,
      this.lock > 0 || this.roll > 0 || this.dash > 0 || this.recovery > 0,
    );
    if (
      !wasGround &&
      this.ground &&
      oldVy < -12 &&
      !this.techWindow &&
      !this.launched &&
      !this.beat &&
      this.punch < 0
    )
      this.perform("touchHeavy", 0.19);
    if (this.short && this.hopTime && this.jumps === 1 && this.vy > 0)
      this.vy = Math.min(this.vy, 9.3);
    if (this.ground) {
      this.airLift = false;
      this.escaped = false;
    }
    if (
      this.launched &&
      this.y < -0.05 &&
      this.y > -2.6 &&
      ((this.x >= 8.67 * this.arenaWidth &&
        this.x - this.vx * d >= 8.67 * this.arenaWidth &&
        this.x + this.vx * d < 8.67 * this.arenaWidth) ||
        (this.x <= -9.75 * this.arenaWidth &&
          this.x - this.vx * d <= -9.75 * this.arenaWidth &&
          this.x + this.vx * d > -9.75 * this.arenaWidth))
    ) {
      if (this.techWindow) {
        this.techWindow = this.lock = this.hurt = 0;
        this.safe = 0.22;
        this.gripLock = 0.21;
        this.launched = false;
        this.vy = 13.8;
        this.vx = -Math.sign(this.x) * 6;
        this.perform("edgeKick", 0.24);
        this.sound("perfect");
        return;
      }
      const rebound = clamp((Math.abs(this.vx) * 0.52) / this.mass, 4.4, 15);
      this.vx = Math.sign(this.x) * rebound;
      this.vy = clamp(rebound * 0.76, 4, 9);
      this.dust = 0.32;
      this.dustX = this.x;
      this.dustY = this.y;
      this.lock = Math.max(this.lock, 0.15);
      this.perform("wallHit", 0.34);
      this.sound("heavy");
      this.launched = false;
    }
    if (!wasGround && this.ground) {
      if (this.punch >= 0 && this.airborne && this.punch > 0.08) {
        const delay =
          this.action === "plunge"
            ? 0.2
            : this.action === "backAir"
              ? 0.125
              : this.hero === 2
                ? 0.048
                : 0.096;
        // A late landing in the last three animation frames is safe. Missing
        // during the active window carries the full landing penalty.
        const motion = clip(this);
        const remaining = motion[2].length - 1 - this.punch * 60;
        const landing =
          remaining <= 3
            ? 0
            : delay *
              (this.connected ? 0.52 : 1) *
              [0.88, 1.16, 1, 1.02, 1.07][this.hero];
        this.lock = Math.max(this.lock, landing);
        this.punch = -1;
        this.queued = false;
        this.chain = this.connected ? 0.23 : 0;
      }
      if (oldVy < -12) {
        this.dust = 0.35;
        this.dustX = this.x;
        this.dustY = this.y;
      }
      if (this.techWindow) {
        this.tech = 0.3;
        this.safe = 0.31;
        this.lock = this.hurt = this.techWindow = 0;
        this.vx = input * 8;
        this.sound("block");
      } else if (this.launched && oldVy < -13) {
        this.perform("floorHit", 0.33);
        this.sound("heavy");
        this.vy = clamp((-oldVy * 0.36) / Math.sqrt(this.mass), 4.5, 12);
        this.vx *= 0.68;
        this.ground = false;
        this.lock = 0.22;
      } else if (oldVy < -7) this.sound("land");
      if (this.airRoll) this.roll = 0;
      this.airRoll = false;
      this.kickoff = 0;
      this.launched = false;
    }
    if (
      this.free &&
      !this.gripLock &&
      this.outside &&
      (!this.neon || Math.abs(this.z) < 8 * this.arenaWidth) &&
      this.punch < 0 &&
      !this.guard &&
      this.vy < 0 &&
      this.y < 0.04 &&
      this.y > -1.91 &&
      Math.abs(this.x - this.edge) <
        (this.ledgeFatigue
          ? 0.93
          : axis * Math.sign(this.x) < -0.55
            ? 1.32
            : 1.12) &&
      this.vertical > -0.6 &&
      axis * Math.sign(this.x) < 0.4
    ) {
      this.cancel();
      this.hang = this.ledgeFatigue ? 0.72 : 1.22;
      this.safe = this.ledgeFatigue ? 0.045 : 0.29;
      this.ledgeFatigue = 2.45;
      this.dir = -Math.sign(this.x);
      this.face = this.dir;
      this.x = this.edge - this.dir * 1.19;
      this.y = -1.78;
      this.vx = this.vy = 0;
      this.sound("block");
    }
  }
}
export class Duel {
  stage?: Stage;
  get visibleFighters() {
    return [this.player, this.cpu];
  }
  history: string[] = [];
  feintLock = 0;
  get personality() {
    return this.level === 2
      ? "Master"
      : ["Bold", "Aggressive", "Fearless", "Defensive", "Tactician"][
          this.cpu.hero
        ];
  }

  ultimate?: Fighter;
  player: Fighter;
  cpu: Fighter;
  time = 90;
  freeze = 0;
  finish = 0;
  winner: number | null = null;
  elapsed = 0;
  event = "";
  banner = 0;
  decision = 0.95;
  axis = 0;
  attack = 0;
  guardDelay = 0;
  powerDelay = 4;
  slow = 0;
  koX = 0;
  koY = 0;
  ko = 0;
  level: number;
  random: () => number;
  constructor(me: number, enemy: number, level: number, random = Math.random) {
    this.level = level;
    this.random = random;
    this.player = new Fighter(me, 1);
    this.cpu = new Fighter(enemy, -1);
    this.player.rival = this.cpu;
    this.cpu.rival = this.player;
  }
  announce(text: string, time = 0.65) {
    this.event = text;
    this.banner = time;
  }
  private reads = new WeakMap<
    Fighter,
    { air: number; guard: number; approach: number; next: number }
  >();
  observed = 0;
  previous = "";
  pattern = 0;
  think(d: number) {
    const b = this.cpu,
      a = this.player,
      gap = a.x - b.x,
      dir = Math.sign(gap),
      dist = b.neon ? Math.hypot(gap, b.z - a.z) : Math.abs(gap),
      l = Math.min(this.level, 2);
    if (
      this.level >= 3 &&
      b.free &&
      !b.guard &&
      b.punch < 0 &&
      !b.outside &&
      !b.grapple &&
      this.feintLock <= 0 &&
      dist < 3.9 &&
      this.pattern >= 2 &&
      a.punch >= 0 &&
      a.punch > 0.028 &&
      !a.connected
    ) {
      this.feintLock = this.level === 4 ? 0.64 : 1.14;
      if (this.random() < (this.level === 4 ? 0.8 : 0.58)) {
        b.defend(0);
        this.guardDelay = 0.17;
        return;
      }
    }
    if (this.observed !== a.hitsStarted) {
      this.observed = a.hitsStarted;
      this.pattern =
        a.action === this.previous
          ? Math.min(4, this.pattern + 1)
          : Math.max(0, this.pattern - 2);
      this.previous = a.action;
      this.history.push(a.action);
      if (this.history.length > 6) this.history.shift();
      this.pattern = Math.max(
        this.pattern,
        this.history.filter((x) => x === a.action).length - 2,
      );
    }
    if (
      b.hero === 4 &&
      b.chargeHeld &&
      (b.plasma > 0.64 || dist < 4.1 || b.punch < 0)
    )
      b.chargeHeld = false;
    if (
      l &&
      b.hurt &&
      b.lock > 0 &&
      b.lock <= 0.082 &&
      !b.launched &&
      !b.escaped &&
      !b.ground &&
      a.combo === 2 &&
      b.stamina >= 0.52 &&
      !b.ice &&
      !a.grapple &&
      this.random() < l * 0.036
    )
      b.defend(-dir);
    if (b.hero === 2)
      b.jumpHeld = b.y > a.y && dist > 3.6 && b.vy < 0 && !b.outside;
    if (b.cpuRelease > 0) {
      b.cpuRelease -= d;
      if (b.cpuRelease <= 0 || !b.free) {
        b.unpress(b.free);
        b.cpuRelease = 0;
      }
      return;
    }
    if (b.hang && b.hang < 0.92) {
      b.climb(this.random() > 0.35);
      return;
    }
    this.decision -= d;
    this.attack -= d * (1 + 0.14 * Math.max(0, this.level - 2));
    this.guardDelay -= d;
    this.powerDelay -= d;
    if (this.guardDelay <= 0) b.release();
    if (
      l &&
      b.launched &&
      b.vy < 0 &&
      b.y > 0 &&
      b.y < 0.72 &&
      !b.outside &&
      !b.techLock &&
      this.random() < l * 0.085
    )
      b.defend(dir);
    if (!b.free || this.decision > 0) return;
    const r = this.random();
    this.decision =
      [0.39, 0.235, 0.155, 0.119, 0.089][this.level] *
      (0.86 + this.random() * 0.31);
    this.axis = 0;
    b.vertical = 0;
    if (b.x > 8.25 * b.arenaWidth || b.x < -9.3 * b.arenaWidth || b.y < -0.22) {
      this.axis = -Math.sign(b.x);
      if (!b.ground && b.vy < 0) {
        if (b.hero === 2 && !b.third && b.jumps >= 2 && b.element <= 0.68)
          b.jump();
        else if (b.y < -0.85 || b.jumps >= 2) b.recover();
        else b.jump();
      }
      return;
    }
    const dy = a.y - b.y,
      h = b.hero;
    if (this.stage?.danger(b.x, b.y) && r < [0.34, 0.77, 0.96][l]) {
      const refuge = this.stage.lifts
        .filter((k) => !k.hidden && !this.stage!.danger(k.x, k.y))
        .sort((u, v) => Math.abs(u.x - b.x) - Math.abs(v.x - b.x))[0];
      const lava = this.stage.id === 2 && this.stage.lava > -0.6;
      this.axis =
        lava && refuge
          ? Math.sign(refuge.x - b.x)
          : Math.sign(b.x - this.stage.zone) || dir;
      if (Math.abs(b.x + 2 * this.axis) > 8 * b.arenaWidth)
        this.axis = -Math.sign(b.x);
      if (b.ground && (lava || b.y > 1 || Math.abs(b.x) > 7)) b.jump();
      return;
    }
    // Sample the rival at decision time. A target switch preserves individual habits.
    if (
      this.level >= 2 &&
      b.arenaWidth > 1 &&
      b.punch < 0 &&
      !b.guard &&
      !b.hang &&
      !b.outside &&
      !a.outside &&
      !a.hang
    ) {
      const habit = this.reads.get(a) ?? {
        air: 0,
        guard: 0,
        approach: 0,
        next: 0,
      };
      this.reads.set(a, habit);
      const decay = [0, 0, 0.75, 0.81, 0.85][this.level];
      habit.air = habit.air * decay + Number(!a.ground) * (1 - decay);
      habit.guard = habit.guard * decay + Number(a.guard) * (1 - decay);
      habit.approach =
        habit.approach * decay + Number(a.vx * dir < -3) * (1 - decay);
      if (
        this.elapsed >= habit.next &&
        !a.safe &&
        Math.abs(dy) < 4.7 &&
        dist < 8.2
      ) {
        if (
          habit.guard > 0.37 &&
          a.guard &&
          dist < 3.86 &&
          b.ground &&
          !b.grabLock &&
          r < 0.72
        ) {
          b.grab();
          habit.next = this.elapsed + 1.1;
          return;
        }
        if (habit.air > 0.55 && dy > 1 && a.vy < 0 && b.ground && r < 0.72) {
          this.axis = clamp((gap + a.vx * 0.17) * 0.45, -1, 1);
          if (dist < 3.6 && !this.attack) {
            b.vertical = 1;
            b.strike();
            this.attack = 0.4;
          } else if (h === 2) b.jump();
          habit.next = this.elapsed + 0.42;
          return;
        }
        if (
          habit.approach > 0.49 &&
          b.ground &&
          dist > 3.4 &&
          Math.abs(b.x) < 7 * b.arenaWidth &&
          r < 0.57
        ) {
          this.axis = -dir;
          if ((h === 3 || h === 4) && !b.skillLock && dist < 6)
            b.direction(-dir, 0);
          habit.next = this.elapsed + 0.73;
          return;
        }
        if (
          h === 2 &&
          !b.ground &&
          dy < -1 &&
          dy > -3.6 &&
          dist < 3.45 &&
          !b.skillLock &&
          b.element < 0.7 &&
          r < 0.65
        ) {
          b.direction(0, -1);
          habit.next = this.elapsed + 0.74;
          return;
        }
      }
    }
    // Keep the ice wall for grounded approaches. Cover a glide without committing to a jump.
    if (
      h === 3 &&
      l &&
      a.gliding &&
      dist < 4.05 &&
      dy > 0 &&
      dy < 3.6 &&
      b.ground &&
      b.free &&
      !b.guard &&
      r < 0.52
    ) {
      b.defend(0);
      this.guardDelay = 0.34;
      this.axis = 0;
      return;
    }
    // React to visible projectiles and landing zones, never to queued inputs.
    const shot = a.field;
    if (
      l &&
      shot &&
      !shot.spent &&
      Math.abs(shot.y - b.y - 1.2) < 1.7 &&
      r < 0.27 * l
    ) {
      const dx = b.x - shot.x;
      if (Math.abs(dx) < 4.4 && (dx * shot.vx > 0 || !shot.vx)) {
        if ((h === 0 || h === 2 || !shot.vx) && b.ground) {
          this.axis = dir;
          b.jump();
        } else {
          b.defend(0);
          this.guardDelay = 0.35;
        }
        return;
      }
    }
    if (
      l &&
      h === 3 &&
      b.field?.slot === 2 &&
      !b.field.spent &&
      dist < 5.6 &&
      dist > 3.25 &&
      Math.abs(b.x) < 5.8 &&
      r < 0.65
    ) {
      this.axis = -dir * 0.62;
      return;
    }
    if (
      l &&
      h === 4 &&
      b.overheat &&
      Math.abs(b.x) < 5.7 &&
      dist < 4.75 &&
      r < 0.68
    ) {
      this.axis = -dir;
      if (a.punch >= 0) b.jump();
      return;
    }
    if (l && h === 2 && !b.ground && b.vy < 0 && dy < -1.4 && dist < 2.6)
      b.vertical = -1;
    if (b.counter > 0 && dist < 4.3) {
      b.strike();
      return;
    }
    if (
      (a.storm >= 0 || a.punch >= 0) &&
      dist < 6 &&
      r < [0.1, 0.39, 0.62][l] + this.pattern * l * 0.044
    ) {
      if (b.hero === 3 && !b.element && l > 0 && !a.gliding) b.vertical = -1;
      b.defend(r < 0.19 && Math.abs(b.x) < 5 ? -dir : 0);
      this.guardDelay = 0.46;
      return;
    }
    if (b.guard) return;
    if (b.hero === 0 && b.relay && dist < 5 && r < 0.65) {
      b.flick(0);
      b.flick(dir);
      return;
    }
    if (b.hero === 3 && a.ice && dist < 4.15 && b.punch < 0) {
      b.strike();
      return;
    }
    if (l && a.guard && dist < 3.78 && !b.grabLock && r < 0.62) {
      b.grab();
      return;
    }
    if (
      !a.outside &&
      b.punch < 0 &&
      !b.windup &&
      this.attack <= 0 &&
      r < [0.26, 0.62, 0.81][l]
    ) {
      if (
        h === 1 &&
        dist < 3.32 &&
        Math.abs(dy) < 1.7 &&
        !b.grabLock &&
        (a.guard || r < 0.32)
      ) {
        b.grab();
        this.attack = 0.66;
        return;
      }
      if (
        h === 2 &&
        b.ground &&
        dist > 4.6 &&
        dist < 7.8 &&
        dy > -0.5 &&
        r < 0.41
      ) {
        this.axis = dir;
        b.jump();
        return;
      }
      if (
        l &&
        this.feintLock <= 0 &&
        dist > 3.2 &&
        dist < 5.3 &&
        Math.abs(b.x) < 5 &&
        r < 0.09 + 0.032 * this.pattern
      ) {
        this.feintLock = 2.35;
        this.axis = -dir;
        this.decision = 0.14;
        return;
      }
      if (!b.skillLock && b.cd > 0 && !b.overheat) {
        const slot = [
          dy > 1.7 && dist < 3
            ? 1
            : dist > 4.6 && dist < 7
              ? 0
              : dist < 3.4 && a.punch >= 0
                ? 3
                : -1,
          b.element >= 0.52 && dist < 3.75 && r < 0.42
            ? 0
            : dist < 3 && dy > 0.65
              ? 1
              : dist > 4 && dist < 6 && a.ground
                ? 2
                : -1,
          dy < -1 && dist < 3.7
            ? 2
            : dy > 1 && dist < 4
              ? 1
              : !b.ground && dist < 3.1
                ? 3
                : -1,
          dist > 3 && dist < 5.9 && a.vx * dir < 0
            ? 2
            : dist < 2.9
              ? 3
              : dist > 6 && dist < 9
                ? 0
                : -1,
          Math.abs(dy) < 1 && dist >= 3 && dist <= 5 && a.ground
            ? 2
            : Math.abs(dy) < 1.9 && dist > 5 && dist < 10
              ? 0
              : dy > 1 && dist < 3
                ? 1
                : dist < 3 && Math.abs(b.x) < 5
                  ? 3
                  : -1,
        ][h];
        if (slot >= 0 && !(slot === 1 && b.airLift)) {
          b.direction([dir, 0, 0, -dir][slot], [0, 1, -1, 0][slot]);
          if (h === 4 && slot === 0 && dist > 6.5) b.chargeHeld = true;
          this.attack = 0.59;
          return;
        }
      }
      if (h >= 3 && dist < 3.8 && Math.abs(b.x) < 5 && r < 0.17) {
        this.axis = -dir;
        return;
      }
    }
    if (l && a.outside && a.y < 1.2 && b.ground) {
      if (dist > 3.55) this.axis = dir * 0.74;
      else if (this.attack <= 0) {
        b.vertical = -1;
        b.strike();
        this.attack = 0.64;
      }
      return;
    }
    if (l && b.ground && b.y - a.y > 2.75 && dist < 4) {
      b.vertical = -1;
      return;
    }
    if (
      l &&
      b.hero === 0 &&
      dist > 4.4 &&
      dist < 6.7 &&
      r < 0.21 &&
      !b.dashLock
    ) {
      b.flick(0);
      b.flickDir = dir;
      b.flickAt = b.t;
      b.flick(dir);
      this.axis = dir;
      this.decision = 0.11;
      return;
    }
    if (
      l &&
      b.hero === 0 &&
      dist < 4.6 &&
      dist > 3.4 &&
      r > 0.87 &&
      Math.abs(b.x) < 5
    ) {
      this.axis = -dir * 0.78;
      this.decision = 0.115;
      return;
    }
    if (b.boss && b.lives <= 2 && dist > 5 && Math.abs(b.x) < 6 && r < 0.68) {
      b.flick(0);
      b.flickDir = dir;
      b.flickAt = b.t;
      b.flick(dir);
      this.axis = dir;
      return;
    }
    if (a.y - b.y > 2.65 && dist < 5 && b.vy <= 0) b.jump();
    if (b.y - a.y > 2.5 && b.ground) {
      this.axis = -Math.sign(b.x);
      return;
    }
    if (
      this.powerDelay <= 0 &&
      dist < b.style.reach + (b.hero === 4 ? 4 : 0) &&
      b.cd === 0 &&
      a.safe === 0 &&
      Math.abs(a.y - b.y) < 2.8
    ) {
      b.special();
      this.powerDelay = 11 - 2 * l;
      return;
    }
    if (dist > 3.6) {
      this.axis =
        dir *
        Math.min(
          1,
          0.56 +
            l * 0.16 +
            Number(b.hero === 1) * 0.12 +
            Number(b.lives < a.lives) * 0.1,
        );
      return;
    }
    if (this.attack <= 0 && Math.abs(a.y - b.y) < 2.3) {
      if (
        l &&
        b.hero === 1 &&
        b.ground &&
        r < 0.13 &&
        !b.guard &&
        b.punch < 0
      ) {
        b.press();
        b.cpuRelease = 0.6 + 0.33 * this.random();
        this.attack = 1.2;
        return;
      }
      b.vertical =
        b.boss && b.lives <= 2
          ? b.ground
            ? 1
            : -1
          : !l
            ? 0
            : b.y - a.y > 0.65
              ? -1
              : a.y - b.y > 0.62 || (b.combo === 1 && r < 0.27)
                ? 1
                : 0;
      b.strike();
      this.attack =
        b.combo < 3 && r < [0.27, 0.6, 0.88][l]
          ? 0.24
          : [1.38, 0.93, 0.59][l] + this.random() * 0.18;
    } else if (r < 0.25 && Math.abs(b.x) < 5) this.axis = -dir * 0.7;
  }
  radius(a: Fighter) {
    return (
      (a.relic === 1 ? 0.64 : 0) +
      timing(a.action)[0] * a.size +
      (a.hero === 1 ? 0.06 : 0) +
      0.19 * a.smash
    );
  }
  volumes(b: Fighter) {
    const gap = b.x - b.rival.x;
    const low = b.guard ? 0.18 : b.land * 0.68;
    // Head, torso and planted foot in the shared 2.5D combat plane.

    const lean =
      b.punch >= 0
        ? 0.16 * b.dir
        : b.brake
          ? -0.12 * b.dir
          : clamp(b.vx / 58, -0.16, 0.16);
    const crouch =
      b.punch >= 0 && ["sweep", "lowCross", "crush"].includes(b.action)
        ? 0.28
        : 0;
    return [
      [
        b.dir * (b.guard ? 0.29 : 0.06) + lean,
        2.54 * b.size - low - crouch,
        1.31 * b.size,
      ],
      [lean * 0.48, 1.17 * b.size - low - crouch * 0.52, 0.94 * b.size],
      [-Math.sign(gap) * 0.47 * b.size, 0.44 * b.size, 0.52 * b.size],
    ];
  }
  target(a: Fighter) {
    const b = a.rival,
      gap = b.x - a.x;
    const distance = Math.hypot(gap, b.z - a.z);
    if (a.neon && this.stage && behindCover(this.stage, a, b)) return null;
    if (
      a.neon &&
      distance >
        (a.storm >= 0 ? a.style.reach : Math.max(3.6, Math.abs(gap) + 0.35))
    )
      return null;
    if (a.connected || b.safe > 0 || b.storm >= 0) return null;
    if (a.storm >= 0) {
      if (
        a.storm < 0.68 ||
        a.storm > 0.75 ||
        Math.abs(gap) > a.style.reach ||
        Math.abs(a.y - b.y) > (a.hero === 2 ? 8 : 3.75)
      )
        return null;
      return [b.x - Math.sign(gap) * 1.14, b.y + 1.98];
    }
    if (a.punch < 0 || (gap * a.dir < 0 && (!a.neon || Math.abs(gap) > 1)))
      return null;
    const point = tip(a);
    if (!point) return null;
    if (
      a.hero === 1 &&
      a.element >= 1 &&
      a.combo === 3 &&
      Math.abs(gap) < 5.72 &&
      Math.abs(a.y - b.y) < 2.95
    )
      return [b.x - Math.sign(gap), b.y + 1.5];
    const [x, y] = point;
    const radius = this.radius(a);
    for (const [dx, height, r] of this.volumes(b)) {
      if (
        (x - (a.neon ? a.x + a.dir * distance : b.x) - dx) ** 2 +
          (y - b.y - height) ** 2 <=
        (radius + r) ** 2
      )
        return point;
    }
    return null;
  }
  resolve(a = this.player, b = this.cpu) {
    const p = this.target(a),
      q = this.target(b);
    if (p && q) {
      const power = (f: Fighter) =>
        Math.round(f.smash * 3) + (f.combo === 3 ? 2 : 1);
      if (power(a) === power(b)) {
        const dir = Math.sign(b.x - a.x) || 1;
        for (const f of [a, b]) {
          f.cancel();
          f.lock = 0.16;
          f.vx = (f === a ? -dir : dir) * 5;
          f.blockSpark = 0.17;
          f.earn(7);
          f.ix = (p[0] + q[0]) / 2;
          f.iy = (p[1] + q[1]) / 2;
          f.waveX = f.waveY = 0;
          f.flash = 0;
          f.impact = 1.3;
        }
        this.freeze = 0.07;
        a.sound("block");
        this.announce("CLASH!");
        return;
      }
      if (power(b) > power(a)) {
        this.contact(b, q);
        return;
      }
    }
    if (p) this.contact(a, p);
    else if (q) this.contact(b, q);
  }
  contact(a: Fighter, point = this.target(a)) {
    if (!point) return;
    const b = a.rival,
      gap = b.x - a.x,
      big = a.storm >= 0;
    const direction = Math.sign(gap) || a.dir;
    a.connected = true;
    if (!big && a.field && a.action === slots[a.field.slot]) {
      a.field.spent = true;
      if (a.field.slot === 0 || a.hero === 0)
        a.field.life = Math.min(0.13, a.field.life);
    }
    if (b.roll > 0.045) {
      if (b.roll > 0.19) {
        b.perfect = 0.51;
        b.counter = 0.62;
        b.earn(27);
        a.storm = -1;
        a.lock = 0.39;
        this.announce("PERFECT DODGE", 0.53);
        b.sound("perfect");
        b.sound("block");
      }
      return;
    }
    if (
      b.ward > 0 &&
      Math.abs(a.y - b.wallY) < 3.6 &&
      (b.wallX - b.x) * (b.wallX - a.x) <= 0
    ) {
      b.ward = 0;
      b.blockSpark = 0.23;
      b.counter = 0.42;
      a.storm = -1;
      a.cancel();
      a.lock = 0.25;
      a.vx = -direction * 5;
      b.sound("wall");
      this.announce("ICE WALL");
      return;
    }
    // The rage wave extends the hit volume. Anchor its spark to the glove.
    const origin =
      !big && a.hero === 1 && a.element >= 1 && a.combo === 3 && a.punch >= 0
        ? (tip(a) ?? point)
        : point;
    a.waveX = point[0] - origin[0];
    a.waveY = point[1] - origin[1];
    [a.ix, a.iy] = origin;
    if (a.neon && !big) {
      const reach = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const ratio = Math.min(1, Math.abs(point[0] - a.x) / reach);
      a.ix = a.x + (b.x - a.x) * ratio;
      a.impactZ = a.z + (b.z - a.z) * ratio;
      a.waveX = 0;
    } else if (a.neon) a.impactZ = b.z;
    a.flash = 0;
    a.contactForce = 0;
    if (b.guard && (b.guardTime < 0.16 || !big)) {
      a.flash = -1;
      const parry = b.guardTime < 0.16;
      b.earn(parry ? 22 : 12);
      b.counter = 0.41;
      if (b.guardTime <= 0.084) {
        b.riposte = 0.235;
        if (b.hero === 2) {
          b.element = Math.max(0, b.element - 0.22);
          b.airTurn = false;
        }
        if (b.hero === 4) {
          b.element = Math.max(0, b.element - 0.22);
          b.overheat = Math.max(0, b.overheat - 0.52);
        }
        if (b.hero === 3) {
          b.element = Math.max(0, b.element - 2.5);
          b.stamina = Math.min(1.19, b.stamina + 0.29);
          b.riposte = 0.32;
        }
        if (b.hero === 1 && b.ground) {
          b.element = clamp(b.element + 0.19);
          // A planted perfect guard is a shorter path to Fury's countercharge.
          b.riposte = 0.32;
          b.skillLock = Math.max(0, b.skillLock - 0.42);
        }
        b.perform("braceHit", 0.21);
        b.sound("perfect");
      }
      b.blockSpark = 0.19;
      // Timed counters reward precision. A held guard takes extra strain on a smash.
      b.stamina = Math.max(
        0,
        b.stamina - (b.guardTime <= 0.084 ? 0.08 : 0.19 + 0.16 * a.smash),
      );
      const broken = b.stamina <= 0;
      if (broken) b.breakGuard();
      this.freeze = 0.042;
      a.cancel();
      a.storm = -1;
      a.lock = parry ? 0.36 : 0.23;
      a.vx = -direction * 3;
      this.announce(
        broken ? "SHIELD BREAK" : parry ? "PERFECT BLOCK" : "BLOCK",
      );
      b.sound("block");
      return;
    }
    b.juggle = b.lock > 0 ? b.juggle + 1 : 1;
    if (
      b.armor > 0 &&
      !big &&
      a.combo < 3 &&
      !a.smash &&
      !slots.includes(a.action)
    ) {
      b.armor = 0;
      b.element = Math.max(0, b.element - 0.25);
      b.percent += 4;
      b.blockSpark = 0.16;
      a.hits++;
      this.freeze = 0.052;
      this.announce("ARMOR", 0.32);
      b.sound("block");
      return;
    }
    const shatter = a.hero === 3 && b.ice > 0 && !big;
    b.cancel();
    if (big) this.ultimate = a;
    a.hits++;
    const finisher = big || a.combo === 3;
    const link = closes.indexOf(a.action);
    const done = !big && link >= 0 && a.route === link && a.confirmed === 2;
    if (done) {
      a.completed = link;
      a.completions++;
      a.confirmed = 3;
      a.markTime = 0.66;
    } else if (!big && a.combo === 1 && a.action === "jab") a.confirmed = 1;
    else if (
      a.combo === 2 &&
      a.route >= 0 &&
      a.action === middle[a.route] &&
      a.confirmed === 1
    )
      a.confirmed = 2;
    else a.confirmed = 0;
    const [_, stun, stop, horizontal, vertical] = timing(a.action);
    const pointFrame = a.punch * 60;
    a.sweet =
      !big &&
      !!finisher &&
      a.punch >= 0 &&
      pointFrame >= clip(a)[0] - 0.001 &&
      pointFrame < clip(a)[0] + 1.5 &&
      Math.abs(gap) > 3.19 &&
      Math.abs(point[0] - b.x) < 1.29;
    const wasGround = b.ground;
    const base = big
      ? a.style.damage
      : Math.round(
          ([0, 7, 9, 16][a.combo] || 7) *
            a.style.power *
            (a.revenge ? 1.45 : 1) *
            (a.rage ? 1.18 : 1),
        );
    const surge = a.hero === 0 && a.element >= 3 && finisher;
    const enraged = a.hero === 1 && a.element >= 1;
    if (a.hero === 4 && !a.overheat && !big) {
      a.element = Math.min(1, a.element + 0.245);
      if (a.element >= 1) {
        a.overheat = 1.28;
        this.announce("OVERHEAT");
      }
    }
    if (a.hero === 3 && a.combo === 3 && !big) b.ice = 0.21;
    const skill =
      !big && ["surge", "vault", "quake", "reversal"].includes(a.action);
    const bonus = skill
      ? [5, 8, 4, 4, 7][a.hero]
      : !big && ["rush", "sweep", "drive", "dive"].includes(a.action)
        ? 2
        : 0;
    const repeats = big ? 0 : a.history.filter((n) => n === a.action).length;
    if (!big) {
      a.history.unshift(a.action);
      a.history.length = Math.min(5, a.history.length);
    }
    const stale = 1 - repeats * 0.054;
    const dmg = Math.round(
      stale *
        (base +
          (a.sweet ? 3 : 0) +
          bonus +
          (surge ? 7 : 0) +
          (a.hero === 4 && !a.overheat ? Math.floor(6 * a.element) : 0) +
          (a.hero === 2 && a.airborne && !big ? 4 : 0)) *
        (1 + 0.85 * a.smash) *
        (a.boss ? 1.16 : 1) *
        (enraged ? 1.23 : 1),
    );
    if (a.hero === 0)
      a.element = surge ? 0 : Math.min(3, a.element + Number(!big));
    if (b.hero === 1) b.element = Math.min(1, b.element + dmg / 62);
    if (enraged && finisher) a.element = 0;
    a.impact =
      surge || enraged ? 1.64 : finisher ? 1.37 : a.hero === 1 ? 1.16 : 0.94;
    if (surge) {
      a.earn(23);
      b.stagger = 0.41;
    }
    b.launched = finisher;
    b.percent += dmg;
    if (!big) a.earn(10 + dmg * 0.58);
    b.earn(dmg * 0.64);
    b.hairSpeed = direction * 148;
    b.perform(
      finisher
        ? "reelHeavy"
        : point[1] - b.y > 1.82
          ? "chin"
          : point[1] - b.y < 1.07
            ? "ankle"
            : "rib",
      finisher ? 0.49 : 0.24,
    );
    b.hemVelocity += 130;
    b.lock = big
      ? 0.43
      : (Math.max(finisher ? 24 : 0, stun) + [0, 1, 0, -0.5, 0.5][a.hero]) / 60;
    b.hurt = finisher ? 0.49 : 0.27;
    b.vx =
      direction *
      (finisher
        ? ((big ? 11.4 : 8.1) +
            b.percent * 0.101 +
            6 * a.smash +
            (surge ? 3 : enraged ? 2 : 0)) *
          a.style.power
        : 1.85);
    b.vy = finisher
      ? a.hero === 2 && big
        ? 16
        : 8.6
      : a.airborne
        ? 5.4
        : 1.55;
    if (!finisher && a.airborne) {
      a.vy = 4.2;
      b.lock = Math.max(b.lock, 0.248);
    }
    b.ground = false;
    b.coyote = 0;
    b.dir = -direction;
    if (!big && a.aim) {
      if (a.aim > 0) {
        b.vy = finisher ? 17 : 11.3;
        b.vx *= 0.54;
        if (!finisher) {
          b.lock = 0.31;
          a.vy = 8.45;
          a.ground = false;
          a.jumps = 1;
        }
      } else if (b.y > 0.06 || b.outside) {
        b.vy = -17;
        b.vx *= 0.62;
        a.vy = 6;
        this.announce("METEOR!");
      }
    }
    if (!big && ["plunge", "airEnd"].includes(a.action)) {
      b.vy = -19;
      b.launched = true;
      a.vy = 6;
    }
    if (skill) {
      const index = slots.indexOf(a.action);

      if (a.action === "vault") {
        b.vy = 13;
        b.vx = direction * 3;
        a.vy = 10;
        a.chain = 0.48;
        a.airborne = true;
      }
      if (a.action === "quake") {
        b.vy = wasGround ? 9 : -19;
        b.launched = true;
        b.vx = direction * 4;
      }
      if (a.action === "surge" || a.action === "reversal") {
        b.vx = direction * (7 + b.percent * 0.055);
        b.vy = 5;
      }
      if (a.hero === 0) {
        a.chain = 0.47;
        a.skillLock *= 0.6;
      }
      if (a.hero === 1) {
        b.vx *= 1.35;
        b.stagger = 0.32;
      }
      if (a.hero === 2) {
        a.vy = Math.max(6, a.vy);
        b.vy += 2;
      }
      if (a.hero === 3) b.ice = 0.28;
      if (a.hero === 4 && !a.overheat) {
        a.lava = 1.48;
        a.lavaZ = b.z;
        a.lavaX = b.x;
        a.lavaY = b.y;
      }
      if (!a.hero) {
        if (index === 2) {
          b.stagger = 0.38;
          a.earn(9);
          if (a.element >= 2) {
            b.ice = 0.12;
            b.percent += 3;
            a.element -= 2;
          }
        }
        if (index === 3) {
          a.safe = 0.15;
          a.vx = -direction * 9;
        }
      }
      if (a.hero === 1) {
        if (index === 1) b.vy = 18;
        if (index === 2) {
          b.vy = 12;
          b.launched = true;
        }
        if (index === 0) b.vx *= 1.14;
      }
      if (a.hero === 2) {
        if (index === 0) b.vx *= 1.42;
        if (index === 3) b.vy = 15;
        if (index === 2) {
          b.vy = -17;
          a.vy = 11;
        }
      }
      if (a.hero === 3 && index === 2) b.ice = 0.56;
      if (a.hero === 4 && index === 1) b.vy = 16;
      if (a.hero === 4 && index === 3) {
        a.vx = -direction * 11;
        a.dash = 0.18;
      }
      this.announce(techniques[a.hero][index]);
    }
    if (!big) {
      b.vx *= horizontal * (a.sweet ? 1.12 : 1);
      b.vy *= vertical;
      if (a.sweet) {
        a.impact = 1.83;
        b.lock += 0.034;
      }
    }
    if (!big && a.action === "riposte") {
      a.impact = 1.94;
      this.slow = 0.122;
      b.vx *= [1.04, 1.08, 0.81, 0.92, 1.07][a.hero];
      b.vy += [1, 2, 5, 1, 0][a.hero];
      a.earn(8);
      a.sound("sync");
      if (a.hero === 3) b.ice = 0.18;
    }
    if (done) {
      const [x, y] = launch[a.hero][link];
      b.vx *= x;
      b.vy *= y;
      if (link === 2 && b.outside) b.vy = -17;
      if (a.hero === 0) {
        a.pursuit = 0.42;
        if (link === 0) a.element = Math.min(3, a.element + 1);
        if (link === 1) a.vy = 7;
        if (link === 2) a.earn(10);
        if (link === 3) a.dashLock = 0;
      }
      if (a.hero === 1) {
        if (link === 0) a.element = clamp(a.element + 0.14);
        if (link === 1) a.grabLock = 0;
        if (link === 3) a.armor = 0.17;
      }
      if (a.hero === 1 && link === 2) b.stagger = 0.27;
      if (a.hero === 2) {
        a.vy = Math.max(a.vy, 6);
        a.ground = false;
        a.pursuit = 0.53;
        if (link === 0) a.element = Math.max(0, a.element - 0.25);
        if (link === 1) a.vy = 10.8;
        if (link === 2) a.vy = 8.5;
        if (link === 3) a.vx = direction * 6;
      }
      if (a.hero === 3) {
        b.ice = link === 2 ? 0.28 : 0.125;
        if (link === 0) a.element = Math.max(0, a.element - 1.1);
        if (link === 1) {
          a.shelf = 1.5;
          a.shelfZ = a.z;
          a.shelfX = a.x + direction * 1.2;
          a.shelfY = a.y + 1.35;
        }
        if (link === 3) a.skillLock *= 0.4;
      }
      if (a.hero === 4 && !a.overheat) {
        if (link === 0) a.element = Math.max(0, a.element - 0.28);
        if (link === 1) a.vy = 7.5;
        if (link === 3) b.percent += Math.floor(a.element * 4);
        a.lava = link === 2 ? 2.25 : 1.1;
        a.lavaZ = b.z;
        a.lavaX = b.x;
        a.lavaY = b.y;
      }
      if (a.precision) {
        b.percent += 3;
        b.vx *= 1.045;
        a.earn(7);
      }
      a.impact = a.precision ? 1.96 : 1.64;
      this.slow = a.precision ? 0.108 : 0.059;
      a.sound(a.precision ? "sync" : "link");
    }
    b.launchPending = false;
    if (finisher || skill) {
      b.vx *= stale / b.mass;
      b.vy *= stale / Math.sqrt(b.mass);
    }
    const pursuitFinish =
      done &&
      a.returnHit &&
      a.precision &&
      a.hero < 2 &&
      a.stamina >= 0.28 &&
      !b.outside;
    if (pursuitFinish) {
      a.stamina -= 0.28;
      b.vx *= a.hero === 0 ? 0.58 : 0.31;
      if (a.hero === 0) {
        // Close the gap without teleporting through edges. Jump can chase the pop.
        b.vy = clamp(b.vy, 7, 12);
        a.vx = direction * 10;
        a.blink = 0.18;
        a.pursuit = 0.52;
      } else {
        // An upward rebound creates a read for both players. Retain air escape.
        b.vy = clamp(Math.abs(b.vy) * 1.25, 10, 15);
        a.armor = 0.16;
        a.grabLock = 0;
        a.scar = 0.85;
        a.scarX = b.x;
      }
      a.impact = 2.1;
      this.slow = 0.14;
    }
    if (shatter) {
      b.ice = 0;
      b.breakIce = 0.35;
      b.percent += 5;
      b.vx += direction * 5;
      b.vy += 2;
      b.lock = Math.max(0.24, b.lock);
      a.impact = 1.6;
      this.announce("ICE SHATTERED", 0.5);
      b.sound("wall");
    }
    if (a.hero === 4 && a.action === "surge" && !big) {
      b.percent += Math.round(a.plasma * 6);
      b.vx *= 1 + 0.4 * a.plasma;
    }
    if (a.hero === 4 && finisher && !a.overheat) b.vx *= 1.14;
    if (a.hero === 3 && finisher && shatter) {
      b.vx *= 1.06;
    }
    if (
      !big &&
      a.hero === 4 &&
      finisher &&
      a.element >= 0.7 &&
      !a.overheat &&
      b.y < 0.3
    ) {
      a.lavaZ = b.z;
      a.lavaX = b.x;
      a.lavaY = b.y;
      a.lava = 1.45;
      a.element -= 0.36;
    }
    if (enraged && finisher && !big) {
      b.vx *= 1.07;
      a.armor = Math.max(a.armor, 0.105);
    }
    if (!big && !finisher && a.airborne && a.hero === 2 && b.juggle <= 2) {
      a.pursuit = Math.max(a.pursuit, 0.3);
      a.element = Math.max(0, a.element - 0.14);
    }
    if (big && a.hero === 3) b.ice = 0.59;
    if (!big && b.juggle >= 4) {
      b.lock = Math.min(b.lock, 0.14);
      b.safe = 0.21;
      b.ice = 0;
      b.juggle = 0;
    }
    if (big && a.hero === 1) a.rage = 3.9;
    if (big && a.hero === 2) a.safe = 2;
    // Rewards are gated by movement, positioning or a resource.
    if (!big && finisher) {
      if (a.hero === 0 && a.sweet && a.element >= 1) {
        a.dashLock = 0;
        a.pursuit = Math.max(a.pursuit, 0.36);
      }
      if (a.hero === 1 && wasGround && enraged) {
        b.vy += 2.2;
        b.vx *= 1.08;
      }
      if (a.hero === 2 && a.airborne && !a.ground) {
        a.airTurn = false;
        a.vy = Math.max(5.4, a.vy);
      }
      if (a.hero === 3 && shatter) {
        a.skillLock *= 0.45;
      }
      if (a.hero === 4 && a.sweet && !a.overheat)
        a.element = Math.max(0, a.element - 0.18);
    }
    // Early contact transfers momentum. Late active frames still connect
    // but spend less time frozen and impart a softer launch.
    let transfer = 1;
    if (!big && a.punch >= 0 && (finisher || skill)) {
      const [first, span] = clip(a);
      const late = smooth((a.punch * 60 - first) / Math.max(1, span - 1));
      const approach = clamp((a.vx * direction - 3) / 11);
      transfer = 1 - 0.083 * late + 0.052 * approach * (1 - late);
      b.vx *= transfer;
      b.vy *= 1 + (transfer - 1) * 0.64;
    }
    if (a.arenaWidth > 1 && !big && skill && a.signatureTime > 0) {
      if (a.hero === 2 && a.action === "quake") {
        a.vy = 13.6;
        a.ground = false;
        a.airTurn = false;
        a.element = Math.max(0, a.element - 0.3);
        b.vy = wasGround ? 11.8 : -20;
      }
      if (a.hero === 1 && a.action === "quake") {
        b.vy += 2.1;
        b.dust = 0.51;
        b.dustX = b.x;
        b.dustY = b.y;
      }
    }
    if (finisher || skill) {
      // Preserve a fraction of the approach speed along the launch normal.
      if (!big && a.arenaWidth > 1) {
        const speed = clamp((a.vx - b.vx * 0.12) * direction, -5, 12);
        b.vx += (direction * speed * 0.095) / b.mass;
        if (a.airborne && a.vy < -6 && b.vy < 0)
          b.vy -= Math.min(2, -a.vy * 0.1);
      }
      b.launchX = b.vx;
      b.launchY = b.vy;
      b.launchPending = true;
      b.adjustLaunch(b.stick);
    }
    a.contactDir = direction;
    a.contactRise = Math.atan2(b.vy, Math.abs(b.vx));
    a.contactForce = clamp((dmg + Math.hypot(b.vx, b.vy) * 0.48) / 32, 0.2, 1);
    this.freeze = clamp(
      (0.018 +
        dmg * 0.0028 +
        (finisher ? 0.034 : 0) +
        (a.hero === 1 ? 0.014 : 0) +
        (done && a.precision && a.hero < 2
          ? a.hero === 0
            ? 0.009
            : 0.021
          : 0) +
        (a.sweet ? 0.008 : 0) +
        (a.arenaWidth > 1 && finisher
          ? 0.009 * clamp(Math.abs(a.vx) / 10)
          : 0)) *
        (big ? 1 : stop * transfer * (a.hero === 0 && !finisher ? 0.92 : 1)) *
        (a.sweet ? 1.24 : 1),
      0.033,
      0.123,
    );
    if ((finisher || skill) && b.y >= -0.15 && b.y < 1.25 && !b.outside) {
      a.scar = 0.86;
      a.scarX = b.x;
    }
    if (
      a.action === "quake" ||
      a.action === "plunge" ||
      (finisher && b.y < 0.25)
    ) {
      b.dust = 0.44;
      b.dustX = b.x;
      b.dustY = b.y;
    }
    if (done)
      this.announce(
        pursuitFinish
          ? a.hero === 0
            ? "FLASH CHASE"
            : "CRIMSON BOUNCE"
          : (a.precision ? "★ " : "") +
              titles[a.hero][link].toLocaleUpperCase("en-US"),
        0.65,
      );
    else if (a.sweet) this.announce("DIRECT HIT!", 0.43);
    else if (surge) this.announce("CHAIN LIGHTNING!");
    else if (enraged && finisher) this.announce("RAGE BURST!");
    else if (a.smash)
      this.announce(a.smash >= 0.95 ? "FULL POWER!" : "HEAVY HIT");
    else if (a.airborne && !big && a.combo >= 2)
      this.announce("AIR ×" + a.combo);
    else if (a.action === "riposte" && !big)
      this.announce("PERFECT COUNTER", 0.54);
    else if (a.revenge && !big) this.announce("COUNTER!");
    else if (!big && a.combo >= 2) this.announce(a.combo + "× COMBO");
    if (
      finisher &&
      b.lives === 1 &&
      (Math.abs(b.x + b.vx * 0.53) > 11.9 * b.arenaWidth ||
        (b.outside && b.vy < -10))
    ) {
      this.slow = 0.54;
      this.announce("FINAL HIT", 0.32);
      this.freeze = 0.14;
    }
    a.sound(big ? "thunder" : finisher ? "heavy" : "hit");
  }
  end(w: number) {
    this.winner = w;
    this.finish = 0;
    for (const [i, a] of [this.player, this.cpu].entries()) {
      a.cancel();
      a.storm = -1;
      a.flash = -1;
      a.result = w === 0 ? 0 : w === (i ? -1 : 1) ? 1 : -1;
      a.x = i ? 2 : -2;
      a.walk = a.capeAngle = a.hemAngle = a.land = 0;
      a.y = a.vx = a.vy = a.lock = a.hurt = a.roll = a.ice = a.safe = 0;
      a.ground = true;
      a.face = a.dir = i ? -1 : 1;
    }
  }
  ringOut(a: Fighter) {
    a.mine = a.burstTime = a.shard = a.breakIce = 0;
    a.launchPending = false;
    a.contactForce = 0;
    a.wallSprint = a.throwLink = a.gateLock = 0;
    a.airTurn = false;
    a.ledgeFatigue = 0;
    a.vaultUsed = a.chaseSpent = false;
    a.third = false;
    a.signatureTime = a.ward = a.lava = a.blink = a.overheat = 0;
    a.gliding = a.jumpHeld = false;
    a.hitPause = a.stopLength = a.runCharge = 0;
    a.element = 0;
    a.dodged = a.wallUsed = a.recovered = a.launched = false;
    a.lives--;
    this.ko = 0.65;
    this.koX = clamp(a.x, -10 * a.arenaWidth, 10 * a.arenaWidth);
    this.koY = clamp(a.y, -2, 6);
    a.sound("heavy");
    a.sound("ko");
    if (!a.lives) {
      this.end(a === this.player ? -1 : 1);
      return;
    }
    this.announce("K.O.!", 0.82);
    a.cancel();
    a.field = undefined;
    a.airChase = a.shelf = a.slip = a.jumpQueue = 0;
    a.storm = -1;
    a.flash = -1;
    a.x = a.rival.x >= 0 ? -3 : 3;
    a.y = 2.35;
    a.vx =
      a.vy =
      a.percent =
      a.ice =
      a.hurt =
      a.lock =
      a.roll =
      a.stagger =
      a.rage =
        0;
    a.ground = false;
    a.jumps = 0;
    if (a.boss && a.lives === 2) {
      a.cd = 0;
      a.rage = 10;
      this.announce("OMEGA • II", 1.3);
    }
    a.safe = 1.35;
    a.stamina = 1;
  }
  protected grappleStep(f: Fighter, input: number, d: number) {
    const v = f.rival;
    v.z = f.z;
    v.vz = 0;
    if (f === this.player && f.grapple > 0.2) this.announce("AIM", 0.32);
    f.grapple = Math.max(0, f.grapple - d);

    if (f.hero === 1 && f.grapple > 0.24) {
      f.x = clamp(
        f.x + input * d * 4.8,
        -9.55 * f.arenaWidth,
        8.47 * f.arenaWidth,
      );
      f.vx = 0;
    }
    if (Math.abs(input) > 0.38 || Math.abs(f.vertical) > 0.38)
      f.throwAxis =
        Math.abs(input) > Math.abs(f.vertical)
          ? Math.sign(input)
          : 2 * Math.sign(f.vertical);
    v.x = f.x + f.dir * (2.36 - 0.23 * smooth((f.span - f.grapple) / 0.28));
    v.y = f.y + 1.63 * smooth((f.span - f.grapple) / 0.29);
    v.ground = false;
    v.vx = v.vy = 0;
    v.lock = 0.32;
    if (v.performance !== "caught")
      v.perform("caught", Math.max(0.01, f.grapple));
    v.beat = Math.max(0.01, v.beat);
    if (f.grapple) return;
    const n = f.throwAxis || f.dir,
      up = n === 2,
      down = n === -2;
    const reverse = !up && !down && n !== f.dir;
    if (!up && !down) f.dir = n;
    f.perform(up ? "tossUp" : down ? "tossDown" : "toss", 0.32);
    v.x = f.x + f.dir * 2.36;
    v.percent += (down ? 12 : up ? 8 : 10) + (f.hero === 1 ? 4 : 0);
    v.vx = (f.dir * (up ? 2 : down ? 3 : 10 + v.percent * 0.082)) / v.mass;
    v.vy = (down ? -21 : up ? 16 : 7) / Math.sqrt(v.mass);
    if (f.arenaWidth > 1 && (up || down)) {
      f.throwLink = 0.38;
      v.vx += clamp(input, -1, 1) * [4.3, 2.8, 4.9, 3.6, 3.2][f.hero];
    }
    // Each throw has a positional reward. Keep release and tech timing shared.
    if (f.arenaWidth > 1) {
      if (reverse) {
        v.vx *= 1.09;
        v.vy *= 0.87;
        f.perform("pivotStop", 0.21);
      }
      if (up && f.hero === 2) {
        f.element = Math.max(0, f.element - 0.22);
        f.throwLink = 0.48;
        v.vy += 1.6;
      }
      if (down && f.hero === 3) {
        f.element = Math.max(0, f.element - 1.4);
        v.slip = 0.28;
      }
      if (reverse && f.hero === 4 && !f.overheat) {
        f.element = clamp(f.element + 0.18, 0, 0.99);
      }
      if (up && f.hero === 0) f.element = Math.min(3, f.element + 1);
    }
    if (down && f.hero === 1) {
      f.dust = 0.4;
      f.dustX = v.x;
      f.dustY = f.y;
      v.percent += 4;
      v.vy = -26;
      this.slow = 0.19;
    }
    v.hurt = 0.43;
    v.launched = true;
    v.beat = 0;
    v.lock = 0.38;
    f.earn(17);
    v.earn(6);
    f.hits++;
    f.sound("heavy");
    this.freeze = 0.055;
    this.announce(up ? "LAUNCH!" : down ? "SLAM!" : "THROW!");
  }
  protected separate(a: Fighter, b: Fighter, d: number) {
    const spatial = a.neon && b.neon && this.stage?.plan;
    if (!spatial && Math.abs(a.z - b.z) > 1.45) return;
    if (
      Math.abs(a.y - b.y) < 2.38 &&
      !a.roll &&
      !b.roll &&
      !a.hang &&
      !b.hang &&
      !a.grapple &&
      !b.grapple
    ) {
      const gap = b.x - a.x,
        width =
          2.54 +
          0.12 * (a.mass + b.mass - 2) -
          0.46 * smooth(Math.abs(a.y - b.y) / 2.38);
      const dz = spatial ? b.z - a.z : 0;
      const distance = spatial ? Math.hypot(gap, dz) : Math.abs(gap);
      if (distance >= width) return;
      const normal = distance ? gap / distance : 1,
        nz = distance ? dz / distance : 0;
      const shift = Math.min(14 * d, width - distance);
      const share = b.mass / (a.mass + b.mass);
      // Transfer closing momentum through the contact normal, with less bounce on the floor.
      const closing = (a.vx - b.vx) * normal + (a.vz - b.vz) * nz;
      if (
        shift &&
        closing > 2 &&
        a.free &&
        b.free &&
        !a.dash &&
        !b.dash &&
        a.punch < 0 &&
        b.punch < 0
      ) {
        const impulse = (closing - 2) * (a.ground && b.ground ? 0.48 : 0.28);
        a.vx -= normal * impulse * share;
        b.vx += normal * impulse * (1 - share);
        if (spatial) {
          a.vz -= nz * impulse * share;
          b.vz += nz * impulse * (1 - share);
        }
      }
      if (spatial) {
        const s = this.stage!;
        pushOnDeck(
          a,
          -normal * shift * share,
          -nz * shift * share,
          s.center,
          s.width * 9.21,
          spatial,
        );
        pushOnDeck(
          b,
          normal * shift * (1 - share),
          nz * shift * (1 - share),
          s.center,
          s.width * 9.21,
          spatial,
        );
      } else {
        a.x -= shift * normal * share;
        b.x += shift * normal * (1 - share);
      }
    }
  }
  protected traps(f: Fighter, d: number) {
    const v = f.rival;

    if (f.mine > 0) {
      f.mine = Math.max(0, f.mine - d);
      if (
        f.mine < 2.62 &&
        Math.hypot(v.x - f.mineX, v.z - f.mineZ) < 1.28 &&
        Math.abs(v.y - f.mineY) < 1.45 &&
        !v.safe &&
        !v.roll &&
        !v.hang &&
        v.storm < 0 &&
        !f.grapple &&
        !v.grapple
      ) {
        f.mine = 0;
        f.burstTime = 0.36;
        f.sound("heavy");
        if (v.guard) v.blockSpark = 0.21;
        else {
          v.cancel();
          v.ground = false;
          v.lock = 0.24;
          v.vy = 12;
          v.vx = Math.sign(v.x - f.mineX) * 5;
          v.hurt = 0.27;
          v.percent += 8;
          f.hits++;
          f.earn(8);
          v.perform("reelLow", 0.26);
          this.announce("EMBER MINE", 0.43);
        }
      }
    }
    if (
      f.lava &&
      !f.burnCD &&
      v.ground &&
      !v.safe &&
      !v.guard &&
      !v.roll &&
      v.storm < 0 &&
      Math.hypot(v.x - f.lavaX, v.z - f.lavaZ) < 1.97 &&
      Math.abs(v.y - f.lavaY) < 0.18
    ) {
      f.burnCD = 0.49;
      v.percent += 4;
      v.blockSpark = 0.09;
      v.sound("lava");
      f.earn(3);
    }
  }
  tick(axis: number, d = step) {
    this.ko = Math.max(0, this.ko - d);
    if (this.winner !== null) {
      this.finish += d;
      this.player.t += d;
      this.cpu.t += d;
      return;
    }
    if (this.freeze > 0) {
      // Late directional input remains effective until hit stop ends.
      this.freeze -= d;
      const v = this.player;
      if (
        this.freeze <= 0 &&
        (v.launched || v.launchPending) &&
        v.hurt &&
        !v.grapple &&
        v.rival.flash === 0
      ) {
        v.adjustLaunch(axis);
        v.launchPending = false;
      }
      return;
    }
    this.slow = Math.max(0, this.slow - d);
    if (this.slow > 0) d *= 0.33;
    this.elapsed += d;
    this.banner -= d;
    this.time = Math.max(0, this.time - d);
    const a = this.player,
      b = this.cpu;
    if (!this.time) {
      this.end(Math.sign(a.lives - b.lives || b.percent - a.percent));
      return;
    }
    const da = b.perfect ? d * 0.32 : d,
      db = a.perfect ? d * 0.32 : d;
    this.stage?.step(d, [a, b]);
    this.feintLock -= d;
    this.think(db);
    a.advance(axis, da);
    b.advance(this.axis, db);
    for (const f of [a, b])
      if (f.grapple) {
        this.grappleStep(f, f === a ? axis : this.axis, d);
        if (f.grapple) return;
      }
    this.separate(a, b, d);
    for (const f of [a, b]) {
      if (
        f.ground &&
        !f.surfaces.some(
          ([left, right, y]) =>
            f.x >= left && f.x <= right && Math.abs(y - f.y) < 0.005,
        )
      )
        f.ground = false;
      f.tx = f.rival.x;
      f.ty = f.rival.y + 1.95;
    }
    const out = (f: Fighter) => f.y < -3.55 || Math.abs(f.x) > 12.15;
    if (out(a) && out(b)) {
      const winner = Math.sign(a.lives - b.lives);
      if (Math.min(a.lives, b.lives) === 1) {
        a.lives--;
        b.lives--;
        this.end(winner);
        return;
      }
      this.ringOut(a);
      this.ringOut(b);
      return;
    }
    if (out(a) || out(b)) {
      this.ringOut(out(a) ? a : b);
      return;
    }
    for (const f of [a, b]) this.traps(f, d);
    this.resolve();
    if (!this.ultimate) {
      stepField(a, d);
      stepField(b, d);
    }
  }
}
