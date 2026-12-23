import { portalColor, type ComicEngine } from "../engine/ComicEngine";
import type { PanelEdge, PortalSpec } from "../engine/types";

function edgeNormal(edge: PanelEdge): { dx: number; dy: number } {
  switch (edge) {
    case "top":
      return { dx: 0, dy: -1 };
    case "bottom":
      return { dx: 0, dy: 1 };
    case "left":
      return { dx: -1, dy: 0 };
    case "right":
      return { dx: 1, dy: 0 };
  }
}

function evalCubicBezier(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number },
  t: number
): { x: number; y: number } {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  };
}

function getPortalCurve(
  engine: ComicEngine,
  portal: PortalSpec
): {
  p0: { x: number; y: number };
  p1: { x: number; y: number };
  p2: { x: number; y: number };
  p3: { x: number; y: number };
} | null {
  const p0 = engine.getPortalEndpointClientPos(portal.from.panelId, portal.from.edge, portal.from.offset);
  const p3 = engine.getPortalEndpointClientPos(portal.to.panelId, portal.to.edge, portal.to.offset);
  if (!p0 || !p3) return null;

  const dist = Math.hypot(p3.x - p0.x, p3.y - p0.y);
  const pull = Math.max(26, Math.min(95, dist * 0.42));
  const n0 = edgeNormal(portal.from.edge);
  const n3 = edgeNormal(portal.to.edge);

  return {
    p0,
    p1: { x: p0.x + n0.dx * pull, y: p0.y + n0.dy * pull },
    p2: { x: p3.x + n3.dx * pull, y: p3.y + n3.dy * pull },
    p3,
  };
}

export function renderOverlay(ctx: CanvasRenderingContext2D, engine: ComicEngine, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h);
  const pal = engine.spec.palette;

  // 1. Always render live cross-gutter transits (objects, raindrops, shockwaves, light beams)
  for (const tr of engine.transits) {
    const portal = engine.getPortal(tr.portalId);
    if (!portal) continue;
    const curve = getPortalCurve(engine, portal);
    if (!curve) continue;
    const pt = evalCubicBezier(curve.p0, curve.p1, curve.p2, curve.p3, tr.progress);
    const col = portalColor(tr.type, pal);

    ctx.save();
    if (tr.payloadKind === "raindrop") {
      ctx.fillStyle = "#3ba4eb";
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, 4.5, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (tr.payloadKind === "marble") {
      ctx.fillStyle = "#f2c14e";
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (tr.payloadKind === "key") {
      ctx.translate(pt.x, pt.y);
      ctx.rotate(tr.progress * 4.5);
      ctx.fillStyle = "#f2c14e";
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2.2;
      ctx.fillRect(-3.5, -4, 7, 22);
      ctx.strokeRect(-3.5, -4, 7, 22);
      ctx.beginPath();
      ctx.arc(-8, -8, 6.5, 0, Math.PI * 2);
      ctx.arc(8, -8, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (tr.payloadKind === "shockwave") {
      ctx.strokeStyle = col;
      ctx.lineWidth = 3.5;
      ctx.globalAlpha = 1 - tr.progress * 0.4;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 10 + tr.progress * 26, 0, Math.PI * 2);
      ctx.stroke();
    } else if (tr.payloadKind === "sunbeam") {
      ctx.strokeStyle = "#ffd966";
      ctx.lineWidth = 12;
      ctx.lineCap = "round";
      ctx.globalAlpha = 0.72 * (1 - tr.progress * 0.25);
      ctx.beginPath();
      ctx.moveTo(curve.p0.x, curve.p0.y);
      ctx.bezierCurveTo(curve.p1.x, curve.p1.y, curve.p2.x, curve.p2.y, pt.x, pt.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 2. Gutter X-Ray Mode: blueprint portal wiring across the gutters
  if (!engine.xrayEnabled) return;

  // Subtle blueprint scrim so wires pop cleanly
  ctx.save();
  ctx.fillStyle = "rgba(15, 24, 38, 0.22)";
  ctx.fillRect(0, 0, w, h);

  for (const portal of engine.spec.portals) {
    const curve = getPortalCurve(engine, portal);
    if (!curve) continue;
    const col = portalColor(portal.type, pal);
    const activePulse = engine.portalPulses.find((p) => p.portalId === portal.id);
    const pulseBoost = activePulse ? 1 - activePulse.age / activePulse.duration : 0;

    // Outer glow
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 5 + pulseBoost * 6;
    ctx.globalAlpha = 0.28 + pulseBoost * 0.45;
    ctx.beginPath();
    ctx.moveTo(curve.p0.x, curve.p0.y);
    ctx.bezierCurveTo(curve.p1.x, curve.p1.y, curve.p2.x, curve.p2.y, curve.p3.x, curve.p3.y);
    ctx.stroke();

    // Animated dashed wire
    ctx.globalAlpha = 0.96;
    ctx.lineWidth = 2.6 + pulseBoost * 1.6;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -engine.time * 42;
    ctx.beginPath();
    ctx.moveTo(curve.p0.x, curve.p0.y);
    ctx.bezierCurveTo(curve.p1.x, curve.p1.y, curve.p2.x, curve.p2.y, curve.p3.x, curve.p3.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Endpoint sockets
    for (const pt of [curve.p0, curve.p3]) {
      ctx.fillStyle = "#fff8e8";
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 6 + pulseBoost * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Traveling signal pip
    const pipT = (engine.time * 0.65) % 1;
    const pip = evalCubicBezier(curve.p0, curve.p1, curve.p2, curve.p3, pipT);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(pip.x, pip.y, 3.8, 0, Math.PI * 2);
    ctx.fill();

    // Midpoint label pill
    const mid = evalCubicBezier(curve.p0, curve.p1, curve.p2, curve.p3, 0.5);
    const tag = `${portal.type.toUpperCase()} · ${portal.label}`;
    ctx.font = '800 10px "Trebuchet MS", monospace';
    const tw = ctx.measureText(tag).width + 14;
    ctx.fillStyle = "rgba(18, 24, 34, 0.92)";
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(mid.x - tw / 2, mid.y - 10, tw, 20, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#fff7e6";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(tag, mid.x, mid.y + 0.5);
    ctx.restore();
  }

  ctx.restore();
}
