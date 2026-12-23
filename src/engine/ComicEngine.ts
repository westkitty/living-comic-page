import { FoleyAudio } from "../audio/foley";
import type {
  ComicPageSpec,
  GutterTransit,
  InteractionCounts,
  LivingComicTelemetry,
  PanelEdge,
  PanelSpec,
  PortalPulse,
  PortalSpec,
  PortalType,
  SfxBurst,
  TelemetryHotspot,
} from "./types";

export interface Raindrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  inSpout?: boolean;
}

export interface SplashDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

export interface Firefly {
  panelId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  size: number;
}

export interface ShockwaveRing {
  panelId: string;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

export interface P1State {
  valveOpen: boolean;
  leverAngle: number;
  rainTimer: number;
  drops: Raindrop[];
  ambientDrops: Raindrop[];
}

export interface P2State {
  pinLoose: boolean;
  pinX: number;
  pinY: number;
  pinVx: number;
  pinVy: number;
  pinRot: number;
  shutterOpen: boolean;
  shutterAngle: number;
  prismGlow: number;
  lightPropagated: boolean;
}

export interface P3State {
  claspOpen: boolean;
  claspProgress: number;
  keyReleased: boolean;
  keyExited: boolean;
  keyX: number;
  keyY: number;
  keyVx: number;
  keyVy: number;
  keyRot: number;
}

export interface P4State {
  waterFill: number; // 0..1
  wheelAngle: number;
  wheelVel: number;
  marbleReleased: boolean;
  marbleExited: boolean;
  marbleX: number;
  marbleY: number;
  marbleVx: number;
  marbleVy: number;
  incomingDrops: Raindrop[];
  splashes: SplashDrop[];
}

export interface P5State {
  rampTilted: boolean;
  rampAngle: number;
  hasMarble: boolean;
  marbleLaunched: boolean;
  marbleSettled: boolean;
  marbleX: number;
  marbleY: number;
  marbleVx: number;
  marbleVy: number;
  bellAngle: number;
  bellVel: number;
  bellRung: boolean;
}

export interface P6State {
  wrenAwake: boolean;
  wrenHop: number;
  hasKey: boolean;
  keyFalling: boolean;
  keyX: number;
  keyY: number;
  keyVx: number;
  keyVy: number;
  keyRot: number;
  wrenWound: boolean;
  wrenFlight: number; // 0..1
  lanternOpen: number; // 0..1
  flowerBloom: number; // 0..1
}

export interface PanelRuntime {
  spec: PanelSpec;
  light: number;
  targetLight: number;
  shake: number;
  shakeX: number;
  shakeY: number;
}

export class ComicEngine {
  public readonly spec: ComicPageSpec;
  public readonly audio = new FoleyAudio();

  public time = 0;
  public solved = false;
  public xrayEnabled = false;

  public panels = new Map<string, PanelRuntime>();
  public p1!: P1State;
  public p2!: P2State;
  public p3!: P3State;
  public p4!: P4State;
  public p5!: P5State;
  public p6!: P6State;

  public sfxBursts: SfxBurst[] = [];
  public transits: GutterTransit[] = [];
  public portalPulses: PortalPulse[] = [];
  public shockwaves: ShockwaveRing[] = [];
  public fireflies: Firefly[] = [];

  public interactionCounts: InteractionCounts = {
    object: 0,
    fluid: 0,
    sound: 0,
    light: 0,
  };

  private nextId = 1;
  private dripSfxCooldown = 0;
  private panelElements = new Map<string, HTMLElement>();

  constructor(spec: ComicPageSpec) {
    this.spec = spec;
    this.reset();
  }

  public registerPanelElement(panelId: string, el: HTMLElement): void {
    this.panelElements.set(panelId, el);
  }

  public reset(): void {
    this.time = 0;
    this.solved = false;
    this.sfxBursts = [];
    this.transits = [];
    this.portalPulses = [];
    this.shockwaves = [];
    this.fireflies = [];
    this.interactionCounts = { object: 0, fluid: 0, sound: 0, light: 0 };

    this.panels.clear();
    for (const ps of this.spec.panels) {
      this.panels.set(ps.id, {
        spec: ps,
        light: ps.initialLight,
        targetLight: ps.initialLight,
        shake: 0,
        shakeX: 0,
        shakeY: 0,
      });
    }

    // Ambient rain in P1
    const ambientDrops: Raindrop[] = [];
    for (let i = 0; i < 24; i++) {
      ambientDrops.push({
        x: Math.random(),
        y: Math.random() * 0.72,
        vx: -0.08,
        vy: 0.65 + Math.random() * 0.35,
      });
    }

    this.p1 = {
      valveOpen: false,
      leverAngle: -0.55,
      rainTimer: 0,
      drops: [],
      ambientDrops,
    };

    this.p2 = {
      pinLoose: false,
      pinX: 0.56,
      pinY: 0.58,
      pinVx: 0,
      pinVy: 0,
      pinRot: 0,
      shutterOpen: false,
      shutterAngle: 0,
      prismGlow: 0,
      lightPropagated: false,
    };

    this.p3 = {
      claspOpen: false,
      claspProgress: 0,
      keyReleased: false,
      keyExited: false,
      keyX: 0.5,
      keyY: 0.44,
      keyVx: 0,
      keyVy: 0,
      keyRot: -0.2,
    };

    this.p4 = {
      waterFill: 0,
      wheelAngle: 0,
      wheelVel: 0,
      marbleReleased: false,
      marbleExited: false,
      marbleX: 0.53,
      marbleY: 0.43,
      marbleVx: 0,
      marbleVy: 0,
      incomingDrops: [],
      splashes: [],
    };

    this.p5 = {
      rampTilted: false,
      rampAngle: 0.14,
      hasMarble: false,
      marbleLaunched: false,
      marbleSettled: false,
      marbleX: 0.05,
      marbleY: 0.62,
      marbleVx: 0,
      marbleVy: 0,
      bellAngle: 0,
      bellVel: 0,
      bellRung: false,
    };

    this.p6 = {
      wrenAwake: false,
      wrenHop: 0,
      hasKey: false,
      keyFalling: false,
      keyX: 0.36,
      keyY: 0.05,
      keyVx: 0,
      keyVy: 0,
      keyRot: 0,
      wrenWound: false,
      wrenFlight: 0,
      lanternOpen: 0,
      flowerBloom: 0,
    };
  }

  public spawnSfx(panelId: string, text: string, x: number, y: number, color: string, scale = 1): void {
    this.sfxBursts.push({
      id: this.nextId++,
      panelId,
      text,
      x,
      y,
      age: 0,
      duration: 1.45,
      color,
      rotation: (Math.random() - 0.5) * 0.24,
      scale,
    });
  }

  public getPortal(id: string): PortalSpec | undefined {
    return this.spec.portals.find((p) => p.id === id);
  }

  private firePortal(
    portalId: string,
    payloadKind: GutterTransit["payloadKind"],
    duration: number,
    vx: number,
    vy: number,
    onArrive: () => void
  ): void {
    const portal = this.getPortal(portalId);
    if (!portal) return;

    this.interactionCounts[portal.type] += 1;
    this.portalPulses.push({
      portalId: portal.id,
      type: portal.type,
      age: 0,
      duration: 0.9,
    });

    const scale = portal.transferVelocityScale ?? 1.0;
    this.transits.push({
      id: this.nextId++,
      portalId: portal.id,
      type: portal.type,
      progress: 0,
      duration,
      payloadKind,
      vx: vx * scale,
      vy: vy * scale,
      onArrive,
    });
  }

  public isInteractableActive(panelId: string): boolean {
    switch (panelId) {
      case "p1":
        return !this.p1.valveOpen;
      case "p4":
        return this.p4.waterFill > 0.08 && !this.p4.marbleReleased;
      case "p5":
        return (this.p4.marbleReleased || this.p5.hasMarble) && !this.p5.bellRung;
      case "p2":
        return this.p2.pinLoose && !this.p2.shutterOpen;
      case "p3":
        return this.p3.claspOpen && !this.p3.keyReleased;
      case "p6":
        return this.p6.wrenAwake && this.p6.hasKey && (this.panels.get("p6")?.light ?? 0) > 0.55 && !this.p6.wrenWound;
      default:
        return false;
    }
  }

  public handlePanelPointer(panelId: string, nx: number, ny: number): void {
    this.audio.unlock();

    if (panelId === "p1") {
      if (!this.p1.valveOpen) {
        this.p1.valveOpen = true;
        this.audio.playValve();
        this.spawnSfx("p1", "CLUNK!", 0.62, 0.44, this.spec.palette.accentFluid, 1.05);
      } else {
        // Extra rain burst on repeat tap
        this.p1.drops.push({ x: 0.58, y: 0.64, vx: 0, vy: 0.65, inSpout: true });
        this.audio.playDrip();
      }
      return;
    }

    if (panelId === "p4") {
      if (this.p4.waterFill > 0.05 && !this.p4.marbleReleased) {
        this.p4.waterFill = Math.min(1, this.p4.waterFill + 0.25);
        this.p4.wheelVel = Math.max(this.p4.wheelVel, 3.4);
        this.audio.playDrip();
        this.spawnSfx("p4", "SPIN!", 0.36, 0.38, this.spec.palette.accentFluid, 0.92);
      } else if (!this.p4.marbleReleased) {
        // Gentle nudge wobble when dry
        this.p4.wheelVel = 1.1;
        this.spawnSfx("p4", "CREAK", 0.36, 0.42, "#8a7558", 0.8);
      }
      return;
    }

    if (panelId === "p5") {
      this.p5.rampTilted = !this.p5.rampTilted;
      this.audio.playValve();
      if (this.p5.rampTilted && this.p5.hasMarble && !this.p5.marbleLaunched && !this.p5.bellRung) {
        this.launchMarbleIntoBell();
      } else if (!this.p5.bellRung) {
        this.spawnSfx("p5", "TILT!", 0.42, 0.52, this.spec.palette.accentObject, 0.95);
      } else {
        // Allow re-ringing the bell for tactile joy
        this.triggerBellClang();
      }
      return;
    }

    if (panelId === "p2") {
      if (!this.p2.pinLoose) {
        const pr = this.panels.get("p2");
        if (pr) pr.shake = 0.28;
        this.audio.playRattle();
        this.spawnSfx("p2", "JAMMED!", 0.52, 0.45, "#7d6858", 0.9);
        return;
      }
      if (!this.p2.shutterOpen) {
        this.p2.shutterOpen = true;
        this.audio.playShutter();
        this.spawnSfx("p2", "SHINE!", 0.54, 0.32, this.spec.palette.accentLight, 1.15);
        const p2Runtime = this.panels.get("p2");
        if (p2Runtime) p2Runtime.targetLight = 1.0;
        this.propagateLightFromP2();
      }
      return;
    }

    if (panelId === "p3") {
      if (!this.p3.claspOpen) {
        this.audio.playKeyClick();
        this.spawnSfx("p3", "LOCKED", 0.5, 0.32, "#6e7a8a", 0.85);
        return;
      }
      if (!this.p3.keyReleased) {
        this.p3.keyReleased = true;
        this.p3.keyVx = (nx - 0.5) * 0.12;
        this.p3.keyVy = 0.28;
        this.audio.playKeyClick();
        this.spawnSfx("p3", "CLINK!", 0.52, 0.58, this.spec.palette.accentObject, 1.05);
      }
      return;
    }

    if (panelId === "p6") {
      const p6Light = this.panels.get("p6")?.light ?? 0;
      if (!this.p6.wrenWound && this.p6.hasKey && this.p6.wrenAwake && p6Light > 0.5) {
        this.p6.wrenWound = true;
        this.audio.playFinale();
        this.spawnSfx("p6", "WHIRR!", 0.36, 0.48, this.spec.palette.brass, 1.1);
      } else if (!this.p6.wrenWound) {
        this.p6.wrenHop = 1.0;
        this.audio.playKeyClick();
        if (!this.p6.wrenAwake) {
          this.spawnSfx("p6", "ZZZ...", 0.36, 0.48, "#6a7b91", 0.85);
        } else {
          this.spawnSfx("p6", "CHIRP!", 0.36, 0.48, this.spec.palette.brass, 0.9);
        }
      } else {
        // Celebration sparkle tap
        this.spawnFireflies(6);
        this.spawnSfx("p6", "BLOOM!", nx, Math.max(0.25, ny - 0.1), this.spec.palette.accentLight, 1.05);
      }
    }
  }

  private launchMarbleIntoBell(): void {
    this.p5.marbleLaunched = true;
    this.p5.marbleSettled = false;
    this.p5.marbleVx = 0.72;
    this.p5.marbleVy = -0.72;
    this.audio.playRoll();
    this.spawnSfx("p5", "ZIP!", 0.45, 0.54, this.spec.palette.accentObject, 0.95);
  }

  private triggerBellClang(): void {
    this.p5.bellRung = true;
    this.p5.bellVel = 8.5;
    this.audio.playClang();
    this.spawnSfx("p5", "CLANG!", 0.72, 0.28, this.spec.palette.accentSound, 1.2);

    this.shockwaves.push({
      panelId: "p5",
      x: 0.76,
      y: 0.44,
      radius: 0.04,
      maxRadius: 0.65,
      alpha: 1,
    });

    const p5r = this.panels.get("p5");
    if (p5r) p5r.shake = 0.45;

    // Cross-panel SOUND leak -> Panel 2 (shakes shutter pin loose)
    this.firePortal("portal-sound-p5-p2", "shockwave", 0.42, 0, -1, () => {
      const p2r = this.panels.get("p2");
      if (p2r) p2r.shake = 0.72;
      this.shockwaves.push({
        panelId: "p2",
        x: 0.54,
        y: 0.92,
        radius: 0.05,
        maxRadius: 0.75,
        alpha: 0.95,
      });
      if (!this.p2.pinLoose) {
        this.p2.pinLoose = true;
        this.p2.pinVx = 0.22;
        this.p2.pinVy = -0.26;
        this.audio.playRattle();
        this.spawnSfx("p2", "RATTLE!", 0.56, 0.46, this.spec.palette.accentSound, 1.05);
      }
    });

    // Cross-panel SOUND leak -> Panel 6 (wakes the clockwork wren)
    this.firePortal("portal-sound-p5-p6", "shockwave", 0.46, 1, 0, () => {
      const p6r = this.panels.get("p6");
      if (p6r) p6r.shake = 0.55;
      this.shockwaves.push({
        panelId: "p6",
        x: 0.08,
        y: 0.52,
        radius: 0.05,
        maxRadius: 0.65,
        alpha: 0.9,
      });
      if (!this.p6.wrenAwake) {
        this.p6.wrenAwake = true;
        this.p6.wrenHop = 1.0;
        this.spawnSfx("p6", "PERK!", 0.36, 0.44, this.spec.palette.accentSound, 1.0);
      }
    });
  }

  private propagateLightFromP2(): void {
    if (this.p2.lightPropagated) return;
    this.p2.lightPropagated = true;

    // P2 -> P3 light portal
    this.firePortal("portal-light-p2-p3", "sunbeam", 0.55, 1, 0, () => {
      const p3r = this.panels.get("p3");
      if (p3r) p3r.targetLight = 1.0;
      const p1r = this.panels.get("p1");
      if (p1r) p1r.targetLight = 0.85;
      if (!this.p3.claspOpen) {
        this.p3.claspOpen = true;
        this.audio.playKeyClick();
        this.spawnSfx("p3", "CLICK!", 0.52, 0.3, this.spec.palette.accentLight, 1.08);
      }
      // Cascade P3 -> P6 light portal
      this.firePortal("portal-light-p3-p6", "sunbeam", 0.55, 0, 1, () => {
        const p6r = this.panels.get("p6");
        if (p6r) p6r.targetLight = 1.0;
        this.spawnSfx("p6", "GLOW!", 0.72, 0.3, this.spec.palette.accentLight, 1.0);
      });
    });

    // P2 -> P5 light portal (and warms P4 softly)
    this.firePortal("portal-light-p2-p5", "sunbeam", 0.5, 0, 1, () => {
      const p5r = this.panels.get("p5");
      if (p5r) p5r.targetLight = 0.95;
      const p4r = this.panels.get("p4");
      if (p4r) p4r.targetLight = 0.85;
    });
  }

  private spawnFireflies(count: number): void {
    const ids = ["p1", "p2", "p3", "p4", "p5", "p6"];
    for (let i = 0; i < count; i++) {
      this.fireflies.push({
        panelId: ids[Math.floor(Math.random() * ids.length)],
        x: 0.12 + Math.random() * 0.76,
        y: 0.2 + Math.random() * 0.65,
        vx: (Math.random() - 0.5) * 0.08,
        vy: -0.04 - Math.random() * 0.06,
        phase: Math.random() * Math.PI * 2,
        size: 2.2 + Math.random() * 2.6,
      });
    }
    if (this.fireflies.length > 54) {
      this.fireflies.splice(0, this.fireflies.length - 54);
    }
  }

  public update(rawDt: number): void {
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.time += dt;
    if (this.dripSfxCooldown > 0) this.dripSfxCooldown -= dt;

    // Update panel light interpolation and screen shake
    for (const pr of this.panels.values()) {
      pr.light += (pr.targetLight - pr.light) * Math.min(1, dt * 2.6);
      if (pr.shake > 0.001) {
        pr.shake = Math.max(0, pr.shake - dt * 1.45);
        const mag = pr.shake * 9;
        pr.shakeX = (Math.random() - 0.5) * 2 * mag;
        pr.shakeY = (Math.random() - 0.5) * 2 * mag;
      } else {
        pr.shake = 0;
        pr.shakeX = 0;
        pr.shakeY = 0;
      }
    }

    this.updateP1(dt);
    this.updateP4(dt);
    this.updateP5(dt);
    this.updateP2(dt);
    this.updateP3(dt);
    this.updateP6(dt);

    // Update gutter transits
    for (let i = this.transits.length - 1; i >= 0; i--) {
      const tr = this.transits[i];
      tr.progress += dt / tr.duration;
      if (tr.progress >= 1) {
        this.transits.splice(i, 1);
        tr.onArrive?.();
      }
    }

    // Update portal pulses
    for (let i = this.portalPulses.length - 1; i >= 0; i--) {
      const pp = this.portalPulses[i];
      pp.age += dt;
      if (pp.age >= pp.duration) this.portalPulses.splice(i, 1);
    }

    // Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += dt * 1.15;
      sw.alpha = Math.max(0, 1 - sw.radius / sw.maxRadius);
      if (sw.radius >= sw.maxRadius) this.shockwaves.splice(i, 1);
    }

    // Update SFX bursts
    for (let i = this.sfxBursts.length - 1; i >= 0; i--) {
      const s = this.sfxBursts[i];
      s.age += dt;
      if (s.age >= s.duration) this.sfxBursts.splice(i, 1);
    }

    // Update fireflies
    for (const f of this.fireflies) {
      f.phase += dt * 3.2;
      f.x += (f.vx + Math.sin(f.phase) * 0.03) * dt;
      f.y += f.vy * dt;
      if (f.y < 0.08) f.y = 0.92;
      if (f.x < 0.06) f.x = 0.94;
      if (f.x > 0.94) f.x = 0.06;
    }
  }

  private updateP1(dt: number): void {
    const p1Light = this.panels.get("p1")?.light ?? 0;
    const rainIntensity = Math.max(0.15, 1 - p1Light * 0.75);

    // Ambient falling rain
    for (const d of this.p1.ambientDrops) {
      d.x += d.vx * dt;
      d.y += d.vy * dt * (0.6 + rainIntensity * 0.6);
      if (d.y > 0.88 || d.x < 0) {
        d.x = 0.05 + Math.random() * 0.95;
        d.y = 0.05 + Math.random() * 0.15;
      }
    }

    const targetLever = this.p1.valveOpen ? 0.52 : -0.55;
    this.p1.leverAngle += (targetLever - this.p1.leverAngle) * Math.min(1, dt * 10);

    if (this.p1.valveOpen) {
      this.p1.rainTimer += dt;
      const interval = this.p4.marbleReleased ? 0.34 : 0.17;
      if (this.p1.rainTimer >= interval) {
        this.p1.rainTimer = 0;
        this.p1.drops.push({
          x: 0.56 + (Math.random() - 0.5) * 0.04,
          y: 0.64,
          vx: (Math.random() - 0.5) * 0.03,
          vy: 0.45,
          inSpout: true,
        });
      }
    }

    for (let i = this.p1.drops.length - 1; i >= 0; i--) {
      const d = this.p1.drops[i];
      d.vy += 1.6 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.y >= 0.98) {
        const vx = d.vx;
        const vy = d.vy;
        this.p1.drops.splice(i, 1);
        // Cross-panel FLUID leak -> Panel 4
        this.firePortal("portal-fluid-p1-p4", "raindrop", 0.3, vx, vy, () => {
          this.p4.incomingDrops.push({
            x: 0.34 + (Math.random() - 0.5) * 0.04,
            y: 0.03,
            vx: vx * 0.5,
            vy: Math.max(0.55, vy * 0.65),
          });
          if (this.interactionCounts.fluid === 1 || this.interactionCounts.fluid === 6) {
            this.spawnSfx("p4", "DRIP!", 0.36, 0.22, this.spec.palette.accentFluid, 0.95);
          }
        });
      }
    }
  }

  private updateP4(dt: number): void {
    for (let i = this.p4.incomingDrops.length - 1; i >= 0; i--) {
      const d = this.p4.incomingDrops[i];
      d.vy += 1.75 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.y >= 0.46) {
        this.p4.incomingDrops.splice(i, 1);
        this.p4.wheelVel = Math.min(5.2, this.p4.wheelVel + 1.15);
        if (!this.p4.marbleReleased) {
          this.p4.waterFill = Math.min(1, this.p4.waterFill + 0.115);
        }
        if (this.dripSfxCooldown <= 0) {
          this.audio.playDrip();
          this.dripSfxCooldown = 0.22;
        }
        for (let s = 0; s < 3; s++) {
          this.p4.splashes.push({
            x: d.x,
            y: 0.46,
            vx: (Math.random() - 0.5) * 0.32,
            vy: -0.18 - Math.random() * 0.22,
            life: 0.45,
          });
        }
      }
    }

    for (let i = this.p4.splashes.length - 1; i >= 0; i--) {
      const sp = this.p4.splashes[i];
      sp.vy += 1.4 * dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.life -= dt;
      if (sp.life <= 0) this.p4.splashes.splice(i, 1);
    }

    this.p4.wheelAngle += this.p4.wheelVel * dt;
    this.p4.wheelVel *= Math.pow(0.28, dt);

    // Release brass marble when water bucket fills
    if (!this.p4.marbleReleased && this.p4.waterFill >= 0.99) {
      this.p4.marbleReleased = true;
      this.p4.marbleVx = 0.22;
      this.p4.marbleVy = 0.05;
      this.audio.playRoll();
      this.spawnSfx("p4", "ROLL!", 0.66, 0.42, this.spec.palette.accentObject, 1.08);
    }

    if (this.p4.marbleReleased && !this.p4.marbleExited) {
      // Sloped wooden track from (0.50, 0.46) to (1.0, 0.75)
      this.p4.marbleVx += 0.72 * dt;
      this.p4.marbleX += this.p4.marbleVx * dt;
      const trackY = 0.45 + ((this.p4.marbleX - 0.5) / 0.5) * 0.29;
      this.p4.marbleY = trackY;
      this.p4.marbleVy = 0.24;

      if (this.p4.marbleX >= 0.98) {
        this.p4.marbleExited = true;
        const exitVx = this.p4.marbleVx;
        const exitVy = this.p4.marbleVy;
        // Cross-panel OBJECT leak -> Panel 5 preserving velocity
        this.firePortal("portal-object-p4-p5", "marble", 0.36, exitVx, exitVy, () => {
          this.p5.hasMarble = true;
          this.p5.marbleX = 0.04;
          this.p5.marbleY = 0.62;
          this.p5.marbleVx = Math.max(0.52, exitVx * 0.85);
          this.p5.marbleVy = -0.05;
          if (this.p5.rampTilted) {
            this.p5.marbleLaunched = true;
            this.p5.marbleVx = 0.82;
            this.p5.marbleVy = -0.62;
          }
          this.spawnSfx("p5", "WHOOSH!", 0.22, 0.48, this.spec.palette.accentObject, 0.95);
        });
      }
    }
  }

  private updateP5(dt: number): void {
    const targetRamp = this.p5.rampTilted ? -0.32 : 0.14;
    this.p5.rampAngle += (targetRamp - this.p5.rampAngle) * Math.min(1, dt * 11);

    // Damped pendulum physics for the hanging brass bell
    const gravityK = 24;
    const bellAcc = -gravityK * Math.sin(this.p5.bellAngle) - 2.6 * this.p5.bellVel;
    this.p5.bellVel += bellAcc * dt;
    this.p5.bellAngle += this.p5.bellVel * dt;

    if (this.p5.hasMarble && !this.p5.marbleSettled) {
      if (this.p5.marbleLaunched) {
        this.p5.marbleVy += 0.95 * dt;
        this.p5.marbleX += this.p5.marbleVx * dt;
        this.p5.marbleY += this.p5.marbleVy * dt;

        // Check collision with hanging brass bell at (0.76, 0.44)
        const dx = this.p5.marbleX - 0.76;
        const dy = this.p5.marbleY - 0.44;
        if (!this.p5.bellRung && dx * dx + dy * dy < 0.028) {
          this.p5.marbleVx = -0.24;
          this.p5.marbleVy = -0.18;
          this.triggerBellClang();
        }

        // Floor bounce after striking bell
        if (this.p5.marbleY >= 0.84) {
          this.p5.marbleY = 0.84;
          this.p5.marbleVy *= -0.42;
          this.p5.marbleVx *= 0.72;
          if (Math.abs(this.p5.marbleVy) < 0.04 && Math.abs(this.p5.marbleVx) < 0.04) {
            this.p5.marbleSettled = true;
          }
        }
        if (this.p5.marbleX < 0.1) {
          this.p5.marbleX = 0.1;
          this.p5.marbleVx = Math.abs(this.p5.marbleVx) * 0.5;
        }
        if (this.p5.marbleX > 0.92) {
          this.p5.marbleX = 0.92;
          this.p5.marbleVx = -Math.abs(this.p5.marbleVx) * 0.5;
        }
      } else {
        // Roll onto flat seesaw cradle at x = 0.44, y = 0.66
        this.p5.marbleX += this.p5.marbleVx * dt;
        this.p5.marbleVx *= Math.pow(0.18, dt);
        this.p5.marbleY = 0.61 + (this.p5.marbleX - 0.04) * 0.14;
        if (this.p5.marbleX >= 0.44) {
          this.p5.marbleX = 0.44;
          this.p5.marbleY = 0.66;
          this.p5.marbleVx = 0;
          this.p5.marbleVy = 0;
          if (this.p5.rampTilted) {
            this.launchMarbleIntoBell();
          }
        }
      }
    }
  }

  private updateP2(dt: number): void {
    if (this.p2.pinLoose && this.p2.pinY < 0.86) {
      this.p2.pinVy += 1.65 * dt;
      this.p2.pinX += this.p2.pinVx * dt;
      this.p2.pinY += this.p2.pinVy * dt;
      this.p2.pinRot += 5.5 * dt;
      if (this.p2.pinY >= 0.86) {
        this.p2.pinY = 0.86;
        this.p2.pinVy = 0;
        this.p2.pinVx = 0;
      }
    }

    const targetShutter = this.p2.shutterOpen ? 1 : 0;
    this.p2.shutterAngle += (targetShutter - this.p2.shutterAngle) * Math.min(1, dt * 4.5);
    const targetGlow = this.p2.shutterOpen ? 1 : 0;
    this.p2.prismGlow += (targetGlow - this.p2.prismGlow) * Math.min(1, dt * 3.0);
  }

  private updateP3(dt: number): void {
    if (this.p3.claspOpen) {
      this.p3.claspProgress = Math.min(1, this.p3.claspProgress + dt * 2.4);
    }

    if (this.p3.keyReleased && !this.p3.keyExited) {
      this.p3.keyVy += 1.75 * dt;
      this.p3.keyX += this.p3.keyVx * dt;
      this.p3.keyY += this.p3.keyVy * dt;
      this.p3.keyRot += 4.2 * dt;

      if (this.p3.keyY >= 0.98) {
        this.p3.keyExited = true;
        const exitVx = this.p3.keyVx;
        const exitVy = this.p3.keyVy;
        // Cross-panel OBJECT leak -> Panel 6 preserving velocity
        this.firePortal("portal-object-p3-p6", "key", 0.42, exitVx, exitVy, () => {
          this.p6.keyFalling = true;
          this.p6.keyX = 0.36;
          this.p6.keyY = 0.05;
          this.p6.keyVx = exitVx * 0.25;
          this.p6.keyVy = Math.max(0.65, exitVy * 0.6);
          this.p6.keyRot = 0.4;
        });
      }
    }
  }

  private updateP6(dt: number): void {
    if (this.p6.wrenHop > 0) {
      this.p6.wrenHop = Math.max(0, this.p6.wrenHop - dt * 2.8);
    }

    if (this.p6.keyFalling) {
      this.p6.keyVy += 1.75 * dt;
      this.p6.keyY += this.p6.keyVy * dt;
      this.p6.keyRot += 5.2 * dt;
      if (this.p6.keyY >= 0.61) {
        this.p6.keyY = 0.61;
        this.p6.keyFalling = false;
        this.p6.hasKey = true;
        this.p6.wrenHop = 0.85;
        this.audio.playKeyClick();
        this.spawnSfx("p6", "SNAP!", 0.36, 0.48, this.spec.palette.accentObject, 1.0);
      }
    }

    if (this.p6.wrenWound) {
      this.p6.wrenFlight = Math.min(1, this.p6.wrenFlight + dt * 0.9);
      if (this.p6.wrenFlight > 0.45) {
        this.p6.lanternOpen = Math.min(1, this.p6.lanternOpen + dt * 1.4);
      }
      if (this.p6.lanternOpen > 0.55) {
        this.p6.flowerBloom = Math.min(1, this.p6.flowerBloom + dt * 1.15);
      }
      if (!this.solved && this.p6.flowerBloom >= 0.95) {
        this.solved = true;
        this.spawnSfx("p6", "BLOOM!", 0.68, 0.24, this.spec.palette.accentLight, 1.28);
        this.spawnFireflies(36);
      }
    }
  }

  public getPortalEndpointClientPos(panelId: string, edge: PanelEdge, offset: number): { x: number; y: number } | null {
    const el = this.panelElements.get(panelId);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    switch (edge) {
      case "top":
        return { x: r.left + r.width * offset, y: r.top };
      case "bottom":
        return { x: r.left + r.width * offset, y: r.bottom };
      case "left":
        return { x: r.left, y: r.top + r.height * offset };
      case "right":
        return { x: r.right, y: r.top + r.height * offset };
    }
  }

  public getTelemetry(): LivingComicTelemetry {
    const panelRects: LivingComicTelemetry["panelRects"] = {};
    const hotspots: TelemetryHotspot[] = [];

    for (const ps of this.spec.panels) {
      const el = this.panelElements.get(ps.id);
      if (el) {
        const r = el.getBoundingClientRect();
        panelRects[ps.id] = { x: r.left, y: r.top, width: r.width, height: r.height };
        for (const it of ps.interactables) {
          hotspots.push({
            panelId: ps.id,
            id: it.id,
            kind: it.kind,
            clientX: r.left + r.width * it.x,
            clientY: r.top + r.height * it.y,
            active: this.isInteractableActive(ps.id),
          });
        }
      }
    }

    return {
      pageId: this.spec.pageId,
      solved: this.solved,
      xrayEnabled: this.xrayEnabled,
      muted: this.audio.muted,
      interactionCounts: { ...this.interactionCounts },
      panelStates: {
        p1: { valveOpen: this.p1.valveOpen, light: Number((this.panels.get("p1")?.light ?? 0).toFixed(2)) },
        p2: { pinLoose: this.p2.pinLoose, shutterOpen: this.p2.shutterOpen, light: Number((this.panels.get("p2")?.light ?? 0).toFixed(2)) },
        p3: { claspOpen: this.p3.claspOpen, keyReleased: this.p3.keyReleased, keyExited: this.p3.keyExited, light: Number((this.panels.get("p3")?.light ?? 0).toFixed(2)) },
        p4: { waterFill: Number(this.p4.waterFill.toFixed(2)), marbleReleased: this.p4.marbleReleased, marbleExited: this.p4.marbleExited },
        p5: { rampTilted: this.p5.rampTilted, hasMarble: this.p5.hasMarble, bellRung: this.p5.bellRung },
        p6: { wrenAwake: this.p6.wrenAwake, hasKey: this.p6.hasKey, wrenWound: this.p6.wrenWound, flowerBloom: Number(this.p6.flowerBloom.toFixed(2)), light: Number((this.panels.get("p6")?.light ?? 0).toFixed(2)) },
      },
      hotspots,
      panelRects,
    };
  }
}

export function portalColor(type: PortalType, palette: ComicPageSpec["palette"]): string {
  switch (type) {
    case "fluid":
      return palette.accentFluid;
    case "object":
      return palette.accentObject;
    case "sound":
      return palette.accentSound;
    case "light":
      return palette.accentLight;
  }
}
