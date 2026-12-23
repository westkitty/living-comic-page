import "./styles.css";
import pageData from "./data/page-01.json";
import { ComicEngine } from "./engine/ComicEngine";
import type { ComicPageSpec } from "./engine/types";
import { renderOverlay } from "./render/OverlayRenderer";
import { renderPanel } from "./render/PanelRenderer";

const spec = pageData as ComicPageSpec;
const engine = new ComicEngine(spec);

const titleEl = document.getElementById("page-title");
const badgeEl = document.getElementById("issue-badge");
const gridEl = document.getElementById("comic-grid");
const overlayCanvas = document.getElementById("gutter-overlay") as HTMLCanvasElement | null;
const btnXray = document.getElementById("btn-xray") as HTMLButtonElement | null;
const btnMute = document.getElementById("btn-mute") as HTMLButtonElement | null;
const btnReset = document.getElementById("btn-reset") as HTMLButtonElement | null;
const btnSchema = document.getElementById("btn-schema") as HTMLButtonElement | null;
const btnCloseSchema = document.getElementById("btn-close-schema") as HTMLButtonElement | null;
const schemaModal = document.getElementById("schema-modal");
const schemaJsonEl = document.getElementById("schema-json");

if (titleEl) titleEl.textContent = spec.title;
if (badgeEl && spec.issueNumber) badgeEl.textContent = spec.issueNumber;
if (schemaJsonEl) schemaJsonEl.textContent = JSON.stringify(spec, null, 2);

interface PanelCanvasEntry {
  panelId: string;
  slot: HTMLElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

const panelEntries: PanelCanvasEntry[] = [];

if (gridEl) {
  const ordered = [...spec.panels].sort((a, b) => a.order - b.order);
  for (const ps of ordered) {
    const slot = document.createElement("div");
    slot.className = "panel-slot";
    slot.dataset.panelId = ps.id;
    slot.setAttribute("role", "button");
    slot.setAttribute("aria-label", `Comic panel ${ps.order}`);

    const canvas = document.createElement("canvas");
    slot.appendChild(canvas);
    gridEl.appendChild(slot);

    const ctx = canvas.getContext("2d");
    if (!ctx) continue;

    engine.registerPanelElement(ps.id, slot);
    panelEntries.push({ panelId: ps.id, slot, canvas, ctx });

    // Touch-friendly pointer handler (supports tap, click, and short drag/flick)
    slot.addEventListener("pointerdown", (ev) => {
      const rect = slot.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
      engine.handlePanelPointer(ps.id, nx, ny);
    });
  }
}

btnXray?.addEventListener("click", () => {
  engine.xrayEnabled = !engine.xrayEnabled;
  btnXray.setAttribute("aria-pressed", String(engine.xrayEnabled));
});

btnMute?.addEventListener("click", () => {
  engine.audio.muted = !engine.audio.muted;
  btnMute.setAttribute("aria-pressed", String(engine.audio.muted));
  btnMute.textContent = engine.audio.muted ? "Sound: Off" : "Sound: On";
});

btnReset?.addEventListener("click", () => {
  engine.reset();
});

btnSchema?.addEventListener("click", () => {
  schemaModal?.classList.remove("hidden");
});

btnCloseSchema?.addEventListener("click", () => {
  schemaModal?.classList.add("hidden");
});

schemaModal?.addEventListener("click", (ev) => {
  if (ev.target === schemaModal) schemaModal.classList.add("hidden");
});

function resizeCanvases(): void {
  const dpr = Math.min(2, window.devicePixelRatio || 1);

  for (const entry of panelEntries) {
    const rect = entry.slot.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (entry.canvas.width !== w || entry.canvas.height !== h) {
      entry.canvas.width = w;
      entry.canvas.height = h;
    }
    entry.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  if (overlayCanvas) {
    const w = Math.max(1, Math.round(window.innerWidth * dpr));
    const h = Math.max(1, Math.round(window.innerHeight * dpr));
    if (overlayCanvas.width !== w || overlayCanvas.height !== h) {
      overlayCanvas.width = w;
      overlayCanvas.height = h;
    }
    const octx = overlayCanvas.getContext("2d");
    octx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
}

window.addEventListener("resize", resizeCanvases);
resizeCanvases();

// Expose read-only telemetry hook for automated verification
window.__LIVING_COMIC__ = () => engine.getTelemetry();

let lastTime = performance.now();
function tick(now: number): void {
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  resizeCanvases();
  engine.update(dt);

  for (const entry of panelEntries) {
    const ps = spec.panels.find((p) => p.id === entry.panelId);
    if (!ps) continue;
    const rect = entry.slot.getBoundingClientRect();
    renderPanel(entry.ctx, engine, ps, rect.width, rect.height);
  }

  if (overlayCanvas) {
    const octx = overlayCanvas.getContext("2d");
    if (octx) {
      renderOverlay(octx, engine, window.innerWidth, window.innerHeight);
    }
  }

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
