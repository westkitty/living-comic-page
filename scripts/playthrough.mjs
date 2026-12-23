import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = path.resolve(import.meta.dirname, "..");
const ARTIFACTS = path.join(ROOT, "artifacts");
const TMP_VIDEO_DIR = path.join(ARTIFACTS, "tmp-video");

fs.mkdirSync(ARTIFACTS, { recursive: true });
fs.rmSync(TMP_VIDEO_DIR, { recursive: true, force: true });
fs.mkdirSync(TMP_VIDEO_DIR, { recursive: true });

const PORT = 4173;
const URL = `http://127.0.0.1:${PORT}/living-comic-page/`;

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await wait(250);
  }
  throw new Error(`Preview server did not become ready at ${url}`);
}

async function clickHotspot(page, panelId) {
  const telemetry = await page.evaluate(() => window.__LIVING_COMIC__?.());
  const hs = telemetry?.hotspots?.find((h) => h.panelId === panelId);
  if (!hs) throw new Error(`Hotspot not found for ${panelId}`);
  await page.mouse.move(hs.clientX, hs.clientY, { steps: 14 });
  await wait(160);
  await page.mouse.click(hs.clientX, hs.clientY);
}

const server = spawn("npx", ["vite", "preview", "--host", "127.0.0.1", "--port", String(PORT), "--strictPort"], {
  cwd: ROOT,
  stdio: "pipe",
});

let browser;
try {
  await waitForServer(URL);

  browser = await chromium.launch({ headless: true });

  // --- DESKTOP PLAYTHROUGH + VIDEO RECORDING (1280x800) ---
  const desktopErrors = [];
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    recordVideo: { dir: TMP_VIDEO_DIR, size: { width: 1280, height: 800 } },
  });
  const page = await context.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error") desktopErrors.push(`console.error: ${msg.text()}`);
  });
  page.on("pageerror", (err) => {
    desktopErrors.push(`pageerror: ${err.message}`);
  });

  await page.goto(URL, { waitUntil: "networkidle" });
  await page.waitForFunction(() => typeof window.__LIVING_COMIC__ === "function");

  // 1. Opening state (~4.5s)
  await wait(4500);
  await page.screenshot({ path: path.join(ARTIFACTS, "01-start-state.png") });

  // 2. Panel 1: open rain-spout valve -> triggers FLUID cross-panel leak into Panel 4
  await clickHotspot(page, "p1");
  await wait(2400);
  await page.screenshot({ path: path.join(ARTIFACTS, "02-mid-chain-leak.png") });

  // Wait for waterwheel bucket to fill and release brass marble -> OBJECT leak P4 -> P5
  await page.waitForFunction(
    () => {
      const t = window.__LIVING_COMIC__?.();
      return t && t.panelStates.p5.hasMarble === true;
    },
    undefined,
    { timeout: 15000 }
  );
  await wait(2500);

  // 3. Panel 5: tilt seesaw ramp -> launches marble into brass bell -> SOUND leak P5 -> P2 & P6
  await clickHotspot(page, "p5");
  await page.waitForFunction(
    () => {
      const t = window.__LIVING_COMIC__?.();
      return t && t.panelStates.p2.pinLoose === true && t.panelStates.p6.wrenAwake === true;
    },
    undefined,
    { timeout: 10000 }
  );
  await wait(3500);

  // 4. Toggle Gutter X-Ray ON to reveal typed portal wiring across gutters
  await page.click('[data-testid="btn-xray"]');
  await wait(3500);
  await page.screenshot({ path: path.join(ARTIFACTS, "03-gutter-xray.png") });

  // 5. Panel 2: open storm shutter while X-Ray is ON so golden LIGHT pulses visibly cross portals!
  await clickHotspot(page, "p2");
  await page.waitForFunction(
    () => {
      const t = window.__LIVING_COMIC__?.();
      return t && t.panelStates.p3.claspOpen === true && t.interactionCounts.light > 0;
    },
    undefined,
    { timeout: 10000 }
  );
  await wait(3500);

  // Toggle Gutter X-Ray OFF to enjoy the sunlit ink-and-halftone page
  await page.click('[data-testid="btn-xray"]');
  await wait(3000);

  // 6. Panel 3: tap freed brass wind-up key -> OBJECT leak P3 -> P6
  await clickHotspot(page, "p3");
  await page.waitForFunction(
    () => {
      const t = window.__LIVING_COMIC__?.();
      return t && t.panelStates.p6.hasKey === true;
    },
    undefined,
    { timeout: 10000 }
  );
  await wait(3500);

  // 7. Panel 6: tap clockwork wren -> winds up, opens lantern, moonflower blooms (FINALE!)
  await clickHotspot(page, "p6");
  await page.waitForFunction(
    () => {
      const t = window.__LIVING_COMIC__?.();
      return t && t.solved === true;
    },
    undefined,
    { timeout: 12000 }
  );

  // Hold on the blooming finale so viewers can savor the whole comic alive (~9s)
  await wait(4000);
  await page.screenshot({ path: path.join(ARTIFACTS, "04-finale.png") });
  await wait(5500);

  const finalTelemetry = await page.evaluate(() => window.__LIVING_COMIC__?.());
  const videoPath = await page.video()?.path();
  await context.close();

  // --- MOBILE PORTRAIT VERIFICATION (390x844) ---
  const mobileErrors = [];
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const mobilePage = await mobileCtx.newPage();
  mobilePage.on("console", (msg) => {
    if (msg.type() === "error") mobileErrors.push(`console.error: ${msg.text()}`);
  });
  mobilePage.on("pageerror", (err) => {
    mobileErrors.push(`pageerror: ${err.message}`);
  });
  await mobilePage.goto(URL, { waitUntil: "networkidle" });
  await mobilePage.waitForFunction(() => typeof window.__LIVING_COMIC__ === "function");
  await wait(900);
  const mobileTelemetry = await mobilePage.evaluate(() => window.__LIVING_COMIC__?.());
  await mobilePage.screenshot({ path: path.join(ARTIFACTS, "05-mobile-portrait.png") });
  await mobileCtx.close();

  // Verify assertions
  const allErrors = [...desktopErrors, ...mobileErrors];
  if (allErrors.length > 0) {
    throw new Error(`Console/page errors detected:\n${allErrors.join("\n")}`);
  }
  if (!finalTelemetry?.solved) {
    throw new Error("Puzzle did not reach solved=true");
  }
  for (const kind of ["object", "fluid", "sound", "light"]) {
    if (!finalTelemetry.interactionCounts[kind] || finalTelemetry.interactionCounts[kind] <= 0) {
      throw new Error(`Expected interactionCounts.${kind} > 0, got ${finalTelemetry.interactionCounts[kind]}`);
    }
  }

  // Verify mobile 2x3 layout: p1 & p2 share top row, p3 is below p1
  const mRects = mobileTelemetry.panelRects;
  const mobileIs2Col =
    Math.abs(mRects.p1.y - mRects.p2.y) < 5 &&
    mRects.p3.y > mRects.p1.y + mRects.p1.height * 0.5;
  if (!mobileIs2Col) {
    throw new Error(`Mobile portrait layout did not arrange as 2x3 grid: ${JSON.stringify(mRects)}`);
  }

  // Move raw webm to known path for ffmpeg transcoding
  const rawWebm = path.join(ARTIFACTS, "raw-playthrough.webm");
  if (!videoPath || !fs.existsSync(videoPath)) {
    throw new Error("Playwright did not produce a recorded video file");
  }
  fs.copyFileSync(videoPath, rawWebm);
  fs.rmSync(TMP_VIDEO_DIR, { recursive: true, force: true });

  console.log(
    JSON.stringify(
      {
        status: "PASS",
        solved: finalTelemetry.solved,
        interactionCounts: finalTelemetry.interactionCounts,
        desktopErrors: desktopErrors.length,
        mobileErrors: mobileErrors.length,
        mobile2x3Verified: mobileIs2Col,
        rawWebm,
      },
      null,
      2
    )
  );
} finally {
  if (browser) await browser.close();
  server.kill("SIGTERM");
}
