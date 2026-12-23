import type { ComicEngine } from "../engine/ComicEngine";
import type { PanelSpec } from "../engine/types";
import {
  drawCrossHatch,
  drawSfxBurst,
  drawTouchCue,
  drawWobblyRect,
  getHalftonePatterns,
  lerpColor,
} from "./printStyle";

export function renderPanel(
  ctx: CanvasRenderingContext2D,
  engine: ComicEngine,
  spec: PanelSpec,
  w: number,
  h: number
): void {
  const runtime = engine.panels.get(spec.id);
  if (!runtime) return;

  const light = runtime.light;
  const pal = engine.spec.palette;
  const patterns = getHalftonePatterns(ctx);

  ctx.save();
  ctx.clearRect(0, 0, w, h);

  // Apply panel vibration shake from cross-panel sound waves
  ctx.translate(runtime.shakeX, runtime.shakeY);

  // 1. Sky / backdrop gradient shifting from stormy dusk to warm golden sunlight
  const skyTop = lerpColor(pal.duskSky, pal.dawnSky, light);
  const skyBot = lerpColor("#7b8fa3", "#fff0c8", light);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, skyTop);
  grad.addColorStop(1, skyBot);
  ctx.fillStyle = grad;
  ctx.fillRect(-12, -12, w + 24, h + 24);

  // 2. Ben-Day halftone dot layer
  ctx.save();
  if (patterns.dusk && light < 0.95) {
    ctx.globalAlpha = (1 - light) * 0.75;
    ctx.fillStyle = patterns.dusk;
    ctx.fillRect(0, 0, w, h * 0.62);
  }
  if (patterns.dawn && light > 0.05) {
    ctx.globalAlpha = light * 0.85;
    ctx.fillStyle = patterns.dawn;
    ctx.fillRect(0, 0, w, h * 0.62);
  }
  ctx.restore();

  // 3. Golden sun rays wash when lit
  if (light > 0.25) {
    ctx.save();
    ctx.globalAlpha = (light - 0.25) * 0.28;
    ctx.fillStyle = "#ffe596";
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(w * (0.1 + i * 0.22), 0);
      ctx.lineTo(w * (0.24 + i * 0.22), 0);
      ctx.lineTo(w * (0.04 + i * 0.24), h);
      ctx.lineTo(w * (-0.08 + i * 0.24), h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. Scene-specific hand-inked illustration + live physics bodies
  switch (spec.scene) {
    case "rainy-eaves":
      drawP1RainyEaves(ctx, engine, w, h, light);
      break;
    case "storm-shutter":
      drawP2StormShutter(ctx, engine, w, h, light);
      break;
    case "rooftop-belfry":
      drawP3RooftopBelfry(ctx, engine, w, h, light);
      break;
    case "attic-waterwheel":
      drawP4AtticWaterwheel(ctx, engine, w, h, light);
      break;
    case "clockmakers-bell":
      drawP5ClockmakersBell(ctx, engine, w, h, light);
      break;
    case "moonflower-lantern":
      drawP6MoonflowerLantern(ctx, engine, w, h, light);
      break;
  }

  // 5. Shockwave rings inside this panel
  for (const sw of engine.shockwaves) {
    if (sw.panelId !== spec.id) continue;
    ctx.save();
    ctx.strokeStyle = pal.accentSound;
    ctx.lineWidth = 3.5;
    ctx.globalAlpha = sw.alpha * 0.85;
    ctx.beginPath();
    ctx.arc(sw.x * w, sw.y * h, sw.radius * Math.min(w, h), 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(sw.x * w, sw.y * h, sw.radius * Math.min(w, h) * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 6. Finale golden firefly motes
  for (const f of engine.fireflies) {
    if (f.panelId !== spec.id) continue;
    const pulse = 0.5 + 0.5 * Math.sin(f.phase);
    ctx.save();
    ctx.fillStyle = "#fff5b8";
    ctx.globalAlpha = 0.45 + pulse * 0.55;
    ctx.beginPath();
    ctx.arc(f.x * w, f.y * h, f.size * (0.9 + pulse * 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 7. Interactive affordance cue (wordless pulsing brass glint)
  if (engine.isInteractableActive(spec.id)) {
    const it = spec.interactables[0];
    if (it) {
      drawTouchCue(ctx, it.x * w, it.y * h, Math.min(w, h) * 0.13, engine.time);
    }
  }

  // 8. Subtle newsprint grain
  if (patterns.grain) {
    ctx.save();
    ctx.fillStyle = patterns.grain;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 9. Comic SFX speech bursts
  for (const sfx of engine.sfxBursts) {
    if (sfx.panelId === spec.id) {
      drawSfxBurst(ctx, sfx, w, h);
    }
  }

  // 10. Bold hand-drawn ink panel frame & tiny corner panel number
  ctx.save();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 4.2;
  drawWobblyRect(ctx, 2.5, 2.5, w - 5, h - 5, spec.frameWobbleSeed ?? spec.order * 13, 1.3);
  ctx.stroke();

  // Panel number stamp
  ctx.fillStyle = pal.paper;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 2;
  ctx.fillRect(9, 9, 26, 20);
  ctx.strokeRect(9, 9, 26, 20);
  ctx.fillStyle = pal.ink;
  ctx.font = '800 11px "Trebuchet MS", monospace';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`0${spec.order}`, 22, 19.5);
  ctx.restore();

  ctx.restore();
}

function drawP1RainyEaves(
  ctx: CanvasRenderingContext2D,
  engine: ComicEngine,
  w: number,
  h: number,
  light: number
): void {
  const ink = engine.spec.palette.ink;
  const s = engine.p1;

  // Ambient ink rain streaks
  ctx.save();
  ctx.strokeStyle = light > 0.5 ? "rgba(255, 240, 200, 0.35)" : "rgba(220, 238, 255, 0.5)";
  ctx.lineWidth = 1.6;
  for (const d of s.ambientDrops) {
    ctx.beginPath();
    ctx.moveTo(d.x * w, d.y * h);
    ctx.lineTo(d.x * w - 4, d.y * h + 13);
    ctx.stroke();
  }
  ctx.restore();

  // Billowing print-comic storm cloud (clean outer ink outline)
  ctx.save();
  const cloudPuffs: [number, number, number][] = [
    [w * 0.28, h * 0.22, w * 0.13],
    [w * 0.44, h * 0.18, w * 0.16],
    [w * 0.62, h * 0.22, w * 0.13],
    [w * 0.76, h * 0.24, w * 0.09],
  ];
  ctx.fillStyle = ink;
  for (const [cx, cy, cr] of cloudPuffs) {
    ctx.beginPath();
    ctx.arc(cx, cy, cr + 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = lerpColor("#3c4b5e", "#f7e7c8", light);
  for (const [cx, cy, cr] of cloudPuffs) {
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Sloped slate rooftop eaves
  ctx.save();
  ctx.fillStyle = lerpColor("#5a4d4c", "#7a5b47", light);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-4, h * 0.45);
  ctx.lineTo(w * 0.56, h * 0.62);
  ctx.lineTo(w * 0.56, h * 0.72);
  ctx.lineTo(-4, h * 0.6);
  ctx.closePath();
  ctx.fill();
  drawCrossHatch(ctx, 0, h * 0.45, w * 0.56, h * 0.27, 8, 0.18);
  ctx.stroke();

  // Apartment brick wall below eaves
  ctx.fillStyle = lerpColor("#8e6d5a", "#c99268", light);
  ctx.fillRect(0, h * 0.68, w * 0.44, h * 0.34);
  ctx.strokeRect(-2, h * 0.68, w * 0.46, h * 0.34);
  ctx.restore();

  // Curved brass rain-spout leading out the bottom border (offset 0.58)
  ctx.save();
  ctx.fillStyle = "#d49b38";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(w * 0.48, h * 0.58);
  ctx.lineTo(w * 0.64, h * 0.58);
  ctx.lineTo(w * 0.64, h * 0.99);
  ctx.lineTo(w * 0.52, h * 0.99);
  ctx.lineTo(w * 0.52, h * 0.67);
  ctx.lineTo(w * 0.48, h * 0.67);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Valve housing & clickable red-handled lever
  const vx = w * 0.62;
  const vy = h * 0.56;
  ctx.save();
  ctx.translate(vx, vy);
  ctx.rotate(s.leverAngle);
  ctx.fillStyle = "#d94e34";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(0, -5, w * 0.18, 10, 4);
  ctx.fill();
  ctx.stroke();
  // Brass knob
  ctx.fillStyle = "#f2c65e";
  ctx.beginPath();
  ctx.arc(w * 0.18, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Valve hub
  ctx.fillStyle = "#f2c65e";
  ctx.beginPath();
  ctx.arc(vx, vy, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Active rain droplets pouring down the spout toward bottom portal
  for (const d of s.drops) {
    ctx.save();
    ctx.fillStyle = "#3ba4eb";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(d.x * w, d.y * h, 4.5, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawP2StormShutter(
  ctx: CanvasRenderingContext2D,
  engine: ComicEngine,
  w: number,
  h: number,
  light: number
): void {
  const ink = engine.spec.palette.ink;
  const s = engine.p2;

  // Dormer stone/brick wall surround
  ctx.save();
  ctx.fillStyle = lerpColor("#6d625c", "#b89678", light);
  ctx.fillRect(0, 0, w, h);
  drawCrossHatch(ctx, 0, 0, w, h, 11, 0.1);

  // Arched window opening
  const wx = w * 0.24;
  const wy = h * 0.18;
  const ww = w * 0.52;
  const wh = h * 0.62;

  ctx.fillStyle = lerpColor("#28394f", "#ffe58f", Math.max(light, s.shutterAngle * 0.9));
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.roundRect(wx, wy, ww, wh, [ww * 0.45, ww * 0.45, 4, 4]);
  ctx.fill();
  ctx.stroke();

  // Crystal sun-prism inside the window
  const px = w * 0.5;
  const py = h * 0.48;
  ctx.save();
  ctx.translate(px, py);
  if (s.prismGlow > 0.05) {
    ctx.globalAlpha = s.prismGlow * 0.65;
    ctx.fillStyle = "#fff1a6";
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.2, 0, Math.PI * 2);
    ctx.fill();
    // Outgoing sunbeam to right border (portal-light-p2-p3)
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(w * 0.52, -26);
    ctx.lineTo(w * 0.52, 22);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();
    // Outgoing sunbeam down (portal-light-p2-p5)
    ctx.beginPath();
    ctx.moveTo(-12, 8);
    ctx.lineTo(-w * 0.22, h * 0.55);
    ctx.lineTo(-w * 0.02, h * 0.55);
    ctx.lineTo(12, 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = s.shutterOpen ? "#fff6cc" : "#89b7d6";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(22, 16);
  ctx.lineTo(-22, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Hinged wooden storm shutters (swing outward as shutterAngle goes 0 -> 1)
  const leafW = ww * 0.5 * (1 - s.shutterAngle * 0.72);
  ctx.fillStyle = lerpColor("#4b5f58", "#6d8c7b", light);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  // Left shutter
  ctx.fillRect(wx - s.shutterAngle * 20, wy + 18, leafW, wh - 20);
  ctx.strokeRect(wx - s.shutterAngle * 20, wy + 18, leafW, wh - 20);
  // Right shutter
  ctx.fillRect(wx + ww - leafW + s.shutterAngle * 20, wy + 18, leafW, wh - 20);
  ctx.strokeRect(wx + ww - leafW + s.shutterAngle * 20, wy + 18, leafW, wh - 20);

  // Brass latch bar & iron pin (rattles loose on SOUND wave!)
  if (!s.shutterOpen) {
    ctx.fillStyle = "#c98f32";
    ctx.fillRect(w * 0.44, h * 0.55, w * 0.14, 9);
    ctx.strokeRect(w * 0.44, h * 0.55, w * 0.14, 9);
  }

  // Iron pin (either in latch or tumbled onto the windowsill)
  ctx.save();
  ctx.translate(s.pinX * w, s.pinY * h);
  ctx.rotate(s.pinRot);
  ctx.fillStyle = s.pinLoose ? "#d94e34" : "#3a3533";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-4, -14, 8, 28, 3);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Windowsill ledge
  ctx.fillStyle = lerpColor("#524640", "#8c6d56", light);
  ctx.fillRect(w * 0.16, h * 0.8, w * 0.68, 14);
  ctx.strokeRect(w * 0.16, h * 0.8, w * 0.68, 14);
  ctx.restore();
}

function drawP3RooftopBelfry(
  ctx: CanvasRenderingContext2D,
  engine: ComicEngine,
  w: number,
  h: number,
  light: number
): void {
  const ink = engine.spec.palette.ink;
  const s = engine.p3;

  // Stone rooftop parapet & drop-chute leading out the bottom edge (offset 0.48)
  ctx.save();
  ctx.fillStyle = lerpColor("#59565c", "#9c8570", light);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.8;
  ctx.fillRect(0, h * 0.68, w * 0.38, h * 0.34);
  ctx.strokeRect(-2, h * 0.68, w * 0.4, h * 0.34);
  ctx.fillRect(w * 0.62, h * 0.68, w * 0.4, h * 0.34);
  ctx.strokeRect(w * 0.62, h * 0.68, w * 0.4, h * 0.34);

  // Brass chute throat in the middle
  ctx.fillStyle = "#8a6d43";
  ctx.fillRect(w * 0.39, h * 0.64, w * 0.22, h * 0.38);
  ctx.strokeRect(w * 0.39, h * 0.64, w * 0.22, h * 0.38);
  ctx.fillStyle = "#26201c";
  ctx.fillRect(w * 0.43, h * 0.66, w * 0.14, h * 0.36);

  // Sun-dial pedestal with unfolding bronze lotus petals
  const cx = w * 0.5;
  const cy = h * 0.54;
  const spread = s.claspProgress * 0.85;

  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(dir * (0.28 + spread));
    ctx.fillStyle = lerpColor("#7c6848", "#e8b343", light);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(dir * 10, -20, 12, 26, dir * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Brass wind-up key (if not yet exited into Panel 6)
  if (!s.keyExited) {
    drawBrassKey(ctx, s.keyX * w, s.keyY * h, s.keyRot, 1.0, ink);
  }
  ctx.restore();
}

function drawP4AtticWaterwheel(
  ctx: CanvasRenderingContext2D,
  engine: ComicEngine,
  w: number,
  h: number,
  light: number
): void {
  const ink = engine.spec.palette.ink;
  const s = engine.p4;

  // Warm attic timber backdrop
  ctx.save();
  ctx.fillStyle = lerpColor("#423834", "#7d6048", light);
  ctx.fillRect(0, 0, w, h);
  drawCrossHatch(ctx, 0, 0, w, h, 10, 0.12);

  // Incoming raindrops from Panel 1
  for (const d of s.incomingDrops) {
    ctx.fillStyle = "#3ba4eb";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(d.x * w, d.y * h, 4.2, 7.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  for (const sp of s.splashes) {
    ctx.fillStyle = "#8cd3ff";
    ctx.beginPath();
    ctx.arc(sp.x * w, sp.y * h, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wooden waterwheel at (0.34, 0.56)
  const wx = w * 0.34;
  const wy = h * 0.58;
  const wr = Math.min(w, h) * 0.22;

  ctx.save();
  ctx.translate(wx, wy);
  ctx.rotate(s.wheelAngle);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.fillStyle = "#9c6c3b";
  ctx.beginPath();
  ctx.arc(0, 0, wr, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(ang) * wr, Math.sin(ang) * wr);
    ctx.stroke();
    ctx.fillRect(Math.cos(ang) * wr - 6, Math.sin(ang) * wr - 4, 12, 8);
    ctx.strokeRect(Math.cos(ang) * wr - 6, Math.sin(ang) * wr - 4, 12, 8);
  }
  ctx.fillStyle = "#d49b38";
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Water fill glass gauge below wheel
  const gx = w * 0.12;
  const gy = h * 0.72;
  const gw = w * 0.28;
  const gh = h * 0.2;
  ctx.fillStyle = "#2b2522";
  ctx.fillRect(gx, gy, gw, gh);
  const fillH = gh * s.waterFill;
  ctx.fillStyle = "#2d8fd9";
  ctx.fillRect(gx, gy + gh - fillH, gw, fillH);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(gx, gy, gw, gh);

  // Sloped wooden marble track leading to right edge (offset 0.72)
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.fillStyle = "#b58148";
  ctx.beginPath();
  ctx.moveTo(w * 0.46, h * 0.48);
  ctx.lineTo(w * 1.02, h * 0.77);
  ctx.lineTo(w * 1.02, h * 0.85);
  ctx.lineTo(w * 0.46, h * 0.56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Brass release latch
  ctx.save();
  ctx.translate(w * 0.56, h * 0.48);
  ctx.rotate(s.marbleReleased ? -1.1 : 0);
  ctx.fillStyle = "#d49b38";
  ctx.fillRect(-4, -22, 8, 26);
  ctx.strokeRect(-4, -22, 8, 26);
  ctx.restore();

  // Gleaming brass marble (if not yet exited into Panel 5)
  if (!s.marbleExited) {
    drawBrassMarble(ctx, s.marbleX * w, s.marbleY * h, 11, ink);
  }
  ctx.restore();
}

function drawP5ClockmakersBell(
  ctx: CanvasRenderingContext2D,
  engine: ComicEngine,
  w: number,
  h: number,
  light: number
): void {
  const ink = engine.spec.palette.ink;
  const s = engine.p5;

  // Workshop backdrop
  ctx.save();
  ctx.fillStyle = lerpColor("#4a3f39", "#8c6d52", light);
  ctx.fillRect(0, 0, w, h);

  // Decorative background ink gear silhouettes
  ctx.strokeStyle = "rgba(28, 24, 22, 0.2)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(w * 0.24, h * 0.3, w * 0.14, 0, Math.PI * 2);
  ctx.stroke();

  // Floor shelf
  ctx.fillStyle = lerpColor("#614937", "#99704b", light);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.fillRect(0, h * 0.84, w, h * 0.18);
  ctx.strokeRect(-2, h * 0.84, w + 4, h * 0.18);

  // Entry lip from left edge (offset 0.62)
  ctx.fillStyle = "#b58148";
  ctx.fillRect(-2, h * 0.62, w * 0.22, 10);
  ctx.strokeRect(-2, h * 0.62, w * 0.22, 10);

  // Interactive wooden seesaw ramp at (0.42, 0.68)
  const rx = w * 0.42;
  const ry = h * 0.72;
  // Fulcrum triangle
  ctx.fillStyle = "#d49b38";
  ctx.beginPath();
  ctx.moveTo(rx, ry);
  ctx.lineTo(rx - 14, h * 0.84);
  ctx.lineTo(rx + 14, h * 0.84);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tilting plank
  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(s.rampAngle);
  ctx.fillStyle = "#c98b44";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(-w * 0.22, -7, w * 0.44, 14, 5);
  ctx.fill();
  ctx.stroke();
  // Catch-cradle rim
  ctx.fillStyle = "#d94e34";
  ctx.fillRect(4, -14, 7, 9);
  ctx.strokeRect(4, -14, 7, 9);
  ctx.restore();

  // Hanging ornate brass bell at (0.76, 0.24)
  const bx = w * 0.76;
  const by = h * 0.18;
  // Ceiling beam
  ctx.fillStyle = "#5c4230";
  ctx.fillRect(w * 0.58, 0, w * 0.38, h * 0.14);
  ctx.strokeRect(w * 0.58, -2, w * 0.38, h * 0.16);

  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(s.bellAngle);
  ctx.fillStyle = s.bellRung ? "#f7cb52" : "#d49b38";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-12, 8);
  ctx.quadraticCurveTo(-20, 44, -28, 62);
  ctx.lineTo(28, 62);
  ctx.quadraticCurveTo(20, 44, 12, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Bell clapper
  ctx.fillStyle = "#3a322d";
  ctx.beginPath();
  ctx.arc(0, 64, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Brass marble inside Panel 5
  if (s.hasMarble) {
    drawBrassMarble(ctx, s.marbleX * w, s.marbleY * h, 11, ink);
  }
  ctx.restore();
}

function drawP6MoonflowerLantern(
  ctx: CanvasRenderingContext2D,
  engine: ComicEngine,
  w: number,
  h: number,
  light: number
): void {
  const ink = engine.spec.palette.ink;
  const s = engine.p6;

  // Distant rooftop silhouettes
  ctx.save();
  ctx.fillStyle = lerpColor("#344052", "#9e7a5c", light);
  ctx.fillRect(0, h * 0.62, w * 0.28, h * 0.4);
  ctx.fillRect(w * 0.72, h * 0.56, w * 0.3, h * 0.44);

  // Foreground rooftop ledge
  ctx.fillStyle = lerpColor("#4a423e", "#876952", light);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.fillRect(0, h * 0.76, w, h * 0.26);
  ctx.strokeRect(-2, h * 0.76, w + 4, h * 0.26);

  // Glass rooftop lantern at (0.68, 0.56)
  const lx = w * 0.68;
  const ly = h * 0.58;
  const lw = w * 0.28;
  const lh = h * 0.36;

  // Radiant bloom aura when solved
  if (s.flowerBloom > 0.05) {
    ctx.save();
    ctx.globalAlpha = s.flowerBloom * 0.65;
    const rg = ctx.createRadialGradient(lx, ly - 8, 6, lx, ly - 8, lw * 1.45);
    rg.addColorStop(0, "#fff8c2");
    rg.addColorStop(0.55, "rgba(255, 210, 90, 0.5)");
    rg.addColorStop(1, "rgba(255, 210, 90, 0)");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(lx, ly - 8, lw * 1.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Lantern glass body
  ctx.fillStyle = light > 0.5 ? "rgba(255, 245, 200, 0.55)" : "rgba(180, 210, 235, 0.32)";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.fillRect(lx - lw / 2, ly - lh / 2, lw, lh);
  ctx.strokeRect(lx - lw / 2, ly - lh / 2, lw, lh);

  // Moonflower stem & petals inside lantern
  ctx.strokeStyle = "#3a7a48";
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(lx, ly + lh / 2 - 4);
  ctx.quadraticCurveTo(lx - 5, ly + 8, lx, ly - 6);
  ctx.stroke();

  const petals = 8;
  const bloomR = 9 + s.flowerBloom * 22;
  ctx.save();
  ctx.translate(lx, ly - 10 - s.flowerBloom * 14);
  for (let i = 0; i < petals; i++) {
    const ang = (i * Math.PI * 2) / petals + engine.time * 0.25 * s.flowerBloom;
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = s.flowerBloom > 0.1 ? "#ffe066" : "#b8c7d9";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, -bloomR * 0.55, 4 + s.flowerBloom * 4, bloomR * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = "#ff9f2e";
  ctx.beginPath();
  ctx.arc(0, 0, 5 + s.flowerBloom * 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Hinged brass lantern lid (opens as lanternOpen -> 1)
  ctx.save();
  ctx.translate(lx + lw / 2, ly - lh / 2);
  ctx.rotate(s.lanternOpen * 1.45);
  ctx.fillStyle = "#c98f32";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-lw - 6, 0);
  ctx.lineTo(-lw / 2, -16);
  ctx.lineTo(6, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Falling wind-up key entering from Panel 3
  if (s.keyFalling) {
    drawBrassKey(ctx, s.keyX * w, s.keyY * h, s.keyRot, 0.9, ink);
  }

  // Silent little brass clockwork wren!
  const hopY = Math.sin(s.wrenHop * Math.PI) * 18;
  const flyT = s.wrenFlight;
  const wrenX = w * (0.34 + flyT * 0.24);
  const wrenY = h * (0.69 - Math.sin(flyT * Math.PI) * 0.34 - flyT * 0.26) - hopY;

  ctx.save();
  ctx.translate(wrenX, wrenY);
  // Key mounted on wren's back once landed
  if (s.hasKey) {
    ctx.save();
    ctx.translate(-14, -10);
    ctx.rotate(-0.6 + (s.wrenWound ? engine.time * 9 : 0));
    drawBrassKey(ctx, 0, 0, 0, 0.62, ink);
    ctx.restore();
  }
  // Wren round brass body
  ctx.fillStyle = "#d99d36";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, 19, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Copper wing (flaps when flying!)
  const wingFlap = s.wrenWound ? Math.sin(engine.time * 24) * 0.7 : 0;
  ctx.save();
  ctx.translate(-2, -2);
  ctx.rotate(wingFlap);
  ctx.fillStyle = "#c46b3b";
  ctx.beginPath();
  ctx.ellipse(-4, 2, 12, 7, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // Beak
  ctx.fillStyle = "#f2c85b";
  ctx.beginPath();
  ctx.moveTo(17, -4);
  ctx.lineTo(27, -1);
  ctx.lineTo(17, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Expressive eye (closed line when asleep, bright circle when awake!)
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.2;
  if (s.wrenAwake) {
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(9, -5, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(10.5, -5, 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(5, -5);
    ctx.lineTo(13, -5);
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}

function drawBrassMarble(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, ink: string): void {
  ctx.save();
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.15, x, y, r);
  g.addColorStop(0, "#fff2bd");
  g.addColorStop(0.55, "#d99a32");
  g.addColorStop(1, "#7d5218");
  ctx.fillStyle = g;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBrassKey(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rot: number,
  scale: number,
  ink: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.fillStyle = "#f2c14e";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  // Shaft
  ctx.fillRect(-3.5, -2, 7, 24);
  ctx.strokeRect(-3.5, -2, 7, 24);
  // Winged clockwork bow
  ctx.beginPath();
  ctx.arc(-10, -8, 8, 0, Math.PI * 2);
  ctx.arc(10, -8, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
