import type { SfxBurst } from "../engine/types";

export function seededRand(seed: number): () => number {
  let s = Math.floor(seed * 9301 + 49297) % 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function lerpColor(hexA: string, hexB: string, t: number): string {
  const c = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const r = Math.round(r1 + (r2 - r1) * c);
  const g = Math.round(g1 + (g2 - g1) * c);
  const b = Math.round(b1 + (b2 - b1) * c);
  return `rgb(${r}, ${g}, ${b})`;
}

let cachedDuskHalftone: CanvasPattern | null = null;
let cachedDawnHalftone: CanvasPattern | null = null;
let cachedGrain: CanvasPattern | null = null;

function makeDotPattern(ctx: CanvasRenderingContext2D, color: string, spacing: number, radius: number): CanvasPattern | null {
  const off = document.createElement("canvas");
  off.width = spacing * 2;
  off.height = spacing * 2;
  const octx = off.getContext("2d");
  if (!octx) return null;
  octx.fillStyle = color;
  const pts = [
    [spacing * 0.5, spacing * 0.5],
    [spacing * 1.5, spacing * 1.5],
  ];
  for (const [x, y] of pts) {
    octx.beginPath();
    octx.arc(x, y, radius, 0, Math.PI * 2);
    octx.fill();
  }
  return ctx.createPattern(off, "repeat");
}

export function getHalftonePatterns(ctx: CanvasRenderingContext2D): {
  dusk: CanvasPattern | null;
  dawn: CanvasPattern | null;
  grain: CanvasPattern | null;
} {
  if (!cachedDuskHalftone) {
    cachedDuskHalftone = makeDotPattern(ctx, "rgba(28, 38, 56, 0.22)", 7, 1.75);
  }
  if (!cachedDawnHalftone) {
    cachedDawnHalftone = makeDotPattern(ctx, "rgba(217, 118, 38, 0.18)", 7, 1.65);
  }
  if (!cachedGrain) {
    const off = document.createElement("canvas");
    off.width = 64;
    off.height = 64;
    const octx = off.getContext("2d");
    if (octx) {
      const rand = seededRand(42);
      for (let i = 0; i < 180; i++) {
        const x = rand() * 64;
        const y = rand() * 64;
        const a = 0.025 + rand() * 0.04;
        octx.fillStyle = i % 2 === 0 ? `rgba(40,30,18,${a})` : `rgba(255,250,235,${a})`;
        octx.fillRect(x, y, 1.5, 1.5);
      }
      cachedGrain = ctx.createPattern(off, "repeat");
    }
  }
  return { dusk: cachedDuskHalftone, dawn: cachedDawnHalftone, grain: cachedGrain };
}

export function drawWobblyRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
  amp = 1.4
): void {
  const rand = seededRand(seed);
  const steps = 10;
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let i = 1; i <= steps; i++) {
    ctx.lineTo(x + (w * i) / steps, y + (rand() - 0.5) * amp * 2);
  }
  for (let i = 1; i <= steps; i++) {
    ctx.lineTo(x + w + (rand() - 0.5) * amp * 2, y + (h * i) / steps);
  }
  for (let i = 1; i <= steps; i++) {
    ctx.lineTo(x + w - (w * i) / steps, y + h + (rand() - 0.5) * amp * 2);
  }
  for (let i = 1; i <= steps; i++) {
    ctx.lineTo(x + (rand() - 0.5) * amp * 2, y + h - (h * i) / steps);
  }
  ctx.closePath();
}

export function drawCrossHatch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  spacing = 7,
  alpha = 0.14
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = `rgba(28, 24, 22, ${alpha})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let d = -h; d < w + h; d += spacing) {
    ctx.moveTo(x + d, y);
    ctx.lineTo(x + d - h, y + h);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawTouchCue(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  time: number,
  color = "#f2b830"
): void {
  const pulse = 0.5 + 0.5 * Math.sin(time * 4.2);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.globalAlpha = 0.45 + pulse * 0.45;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(x, y, r * (0.95 + pulse * 0.16), 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Four-point brass glint star
  const gx = x + r * 0.72;
  const gy = y - r * 0.72;
  const sr = 5 + pulse * 4;
  ctx.fillStyle = "#fff6d6";
  ctx.strokeStyle = "#1c1816";
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? sr : sr * 0.32;
    const px = gx + Math.cos(ang) * rad;
    const py = gy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawSfxBurst(ctx: CanvasRenderingContext2D, sfx: SfxBurst, w: number, h: number): void {
  const t = Math.min(1, sfx.age / sfx.duration);
  const pop = t < 0.18 ? 0.5 + (t / 0.18) * 0.65 : t < 0.32 ? 1.15 - ((t - 0.18) / 0.14) * 0.15 : 1.0;
  const alpha = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1;
  const px = sfx.x * w;
  const py = sfx.y * h - t * 18;

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(sfx.rotation);
  ctx.scale(pop * sfx.scale, pop * sfx.scale);
  ctx.globalAlpha = alpha;

  // Starburst comic bubble
  const spikes = 12;
  const rx = 38 + sfx.text.length * 4.2;
  const ry = 22;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const ang = (i * Math.PI) / spikes;
    const factor = i % 2 === 0 ? 1.12 : 0.76;
    const bx = Math.cos(ang) * rx * factor;
    const by = Math.sin(ang) * ry * factor;
    if (i === 0) ctx.moveTo(bx, by);
    else ctx.lineTo(bx, by);
  }
  ctx.closePath();

  // Ink shadow
  ctx.save();
  ctx.translate(3, 3);
  ctx.fillStyle = "#1c1816";
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#fff6dc";
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = "#1c1816";
  ctx.stroke();

  // Bold comic lettering
  ctx.font = '900 15px "Trebuchet MS", "Impact", "Arial Black", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = "#1c1816";
  ctx.strokeText(sfx.text, 0, 1);
  ctx.fillStyle = sfx.color;
  ctx.fillText(sfx.text, 0, 1);

  ctx.restore();
}
