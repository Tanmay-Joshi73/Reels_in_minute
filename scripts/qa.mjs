// Visual + functional QA for the scroll journey.
// Usage: node scripts/qa.mjs [baseUrl] [--only=desktop,mobile] [--frames]
// Headless Chromium uses SwiftShader (software WebGL), so FPS numbers here are
// not representative of real GPUs; visuals and behaviour are.
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const BASE = args.find((a) => a.startsWith("http")) ?? "http://localhost:3001";
const only = (args.find((a) => a.startsWith("--only="))?.split("=")[1] ?? "").split(",").filter(Boolean);
const FRAMES = args.includes("--frames");
// --dense: a frame every 0.005 of p across the S1→2, S3→4 and S4→5 boundaries (desktop).
const DENSE = args.includes("--dense");
const OUT = path.resolve("qa");

const VIEWPORTS = {
  desktop: { width: 1680, height: 1050 },
  "1440": { width: 1440, height: 900 },
  "1024": { width: 1024, height: 768 },
  mobile: { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
};

const SHOTS = [
  ["01-moment", 0.0],
  ["01-moment", 0.08],
  ["02-craft", 0.17],
  ["02-craft", 0.22],
  ["02-craft", 0.29],
  ["02-craft", 0.36],
  ["02-craft", 0.41],
  ["02-craft", 0.445],
  ["03-transform", 0.5],
  ["03-transform", 0.55],
  ["03-transform", 0.63],
  ["04-live", 0.7],
  ["04-live", 0.76],
  ["04-live", 0.86],
  ["05-contact", 0.93],
];

const report = { base: BASE, when: new Date().toISOString(), viewports: {}, errors: [], requests: [] };

const browser = await chromium.launch({
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
});

async function settle(page, ms = 900) {
  await page.waitForTimeout(ms);
}

for (const [name, vp] of Object.entries(VIEWPORTS)) {
  if (only.length && !only.includes(name)) continue;
  const dir = path.join(OUT, name);
  fs.mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: vp.deviceScaleFactor ?? 1 });
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on("console", (m) => m.type() === "error" && !/hmr|WebSocket/i.test(m.text()) && consoleErrors.push(m.text()));
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  page.on("requestfailed", (r) => !/_next\/webpack-hmr|hmr/.test(r.url()) && consoleErrors.push(`requestfailed ${r.url()} ${r.failure()?.errorText}`));
  const remote = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (!["localhost", "127.0.0.1"].includes(u.hostname) && !u.protocol.startsWith("data") && !u.protocol.startsWith("blob")) remote.push(r.url());
  });

  const stats = [];
  // First open with ?debug so the probe publishes stats.
  let first = true;
  for (const [label, p] of SHOTS) {
    if (first) {
      await page.goto(`${BASE}/?debug&p=${p}`, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => window.__journeyStats?.video?.readyState >= 2, null, { timeout: 30000 }).catch(() => {});
      await settle(page, 2500);
      first = false;
    } else {
      // Jump within the same page (keeps the canvas warm), deterministic.
      await page.evaluate((p) => window.__journeyGoTo?.(p), p);
      await settle(page, 1500);
    }
    const file = path.join(dir, `${label}-p${String(Math.round(p * 1000)).padStart(3, "0")}.png`);
    await page.evaluate(() => document.getElementById("journey-debug")?.style.setProperty("display", "none"));
    await page.screenshot({ path: file });
    await page.evaluate(() => document.getElementById("journey-debug")?.style.removeProperty("display"));
    stats.push({ p, ...(await page.evaluate(() => window.__journeyStats ?? null)) });
  }

  // Transition frame sequences (scene boundaries).
  if (FRAMES) {
    const seqs = { "s1-s2": [0.13, 0.2], "s2-s3": [0.42, 0.49], "s3-s4": [0.62, 0.73], "s4-s5": [0.86, 0.95] };
    for (const [seq, [a, b]] of Object.entries(seqs)) {
      const sdir = path.join(dir, "frames", seq);
      fs.mkdirSync(sdir, { recursive: true });
      for (let i = 0; i <= 8; i++) {
        const p = a + ((b - a) * i) / 8;
        await page.evaluate((p) => window.__journeyGoTo?.(p), p);
        await settle(page, 700);
        await page.evaluate(() => document.getElementById("journey-debug")?.style.setProperty("display", "none"));
        await page.screenshot({ path: path.join(sdir, `${String(i).padStart(2, "0")}-p${p.toFixed(3)}.png`) });
      }
    }
  }

  if (DENSE && name === "desktop") {
    const seqs = { "s1-s2": [0.1, 0.25], "s3-s4": [0.6, 0.76], "s4-s5": [0.84, 1.0] };
    for (const [seq, [a, b]] of Object.entries(seqs)) {
      const sdir = path.join(dir, "dense", seq);
      fs.mkdirSync(sdir, { recursive: true });
      const n = Math.round((b - a) / 0.005);
      for (let i = 0; i <= n; i++) {
        const p = +(a + i * 0.005).toFixed(3);
        await page.evaluate((p) => window.__journeyGoTo?.(p), p);
        await settle(page, 450);
        await page.evaluate(() => document.getElementById("journey-debug")?.style.setProperty("display", "none"));
        await page.screenshot({ path: path.join(sdir, `p${p.toFixed(3)}.png`) });
      }
    }
  }

  report.viewports[name] = { stats, consoleErrors, remote: [...new Set(remote)] };
  await ctx.close();
}

// Contact section, form, reduced motion (desktop only).
if (!only.length || only.includes("desktop")) {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    window.__opened = [];
    window.open = (u) => {
      window.__opened.push(u);
      return window.__blockPopups ? null : { opener: 1 };
    };
  });
  await page.goto(`${BASE}/#contact`, { waitUntil: "domcontentloaded" });
  await settle(page, 4000);
  await page.locator("#contact").scrollIntoViewIfNeeded();
  await settle(page, 1500);
  await page.screenshot({ path: path.join(OUT, "desktop", "05-contact-section.png"), fullPage: false });
  await page.locator("#contact form").screenshot({ path: path.join(OUT, "desktop", "05-contact-form.png") });

  const form = {};
  // 1. Empty submit → inline errors, focus on first.
  await page.getByRole("button", { name: "Send on WhatsApp" }).click();
  form.errors = await page.locator('[aria-invalid="true"]').count();
  form.focused = await page.evaluate(() => document.activeElement?.getAttribute("name"));
  await page.locator("#contact form").screenshot({ path: path.join(OUT, "desktop", "05-form-errors.png") });
  // 2. Popup blocked → alert with fallback links.
  await page.fill("#f-name", "QA Tester");
  await page.fill("#f-phone", "+91 90000 00000");
  await page.fill("#f-event", "QA Fest");
  await page.evaluate(() => (window.__blockPopups = true));
  await page.getByRole("button", { name: "Send on WhatsApp" }).click();
  form.blockedAlert = await page.getByRole("alert").count();
  await page.locator("#contact form").screenshot({ path: path.join(OUT, "desktop", "05-form-blocked.png") });
  // 3. Success → status panel and correct payload.
  await page.evaluate(() => (window.__blockPopups = false));
  await page.getByRole("button", { name: "Send on WhatsApp" }).click();
  await settle(page, 300);
  form.status = await page.getByRole("status").filter({ hasText: "Your brief is ready" }).count();
  const opened = await page.evaluate(() => window.__opened);
  const last = opened.at(-1) ?? "";
  form.waNumber = last.includes("wa.me/919766525043");
  form.payload = decodeURIComponent(last.split("text=")[1] ?? "");
  report.form = form;
  await ctx.close();

  const rctx = await browser.newContext({ viewport: VIEWPORTS.desktop, reducedMotion: "reduce" });
  const rp = await rctx.newPage();
  const rErrors = [];
  rp.on("pageerror", (e) => rErrors.push(String(e)));
  await rp.goto(BASE, { waitUntil: "networkidle" });
  await settle(rp, 1000);
  report.reducedMotion = {
    canvas: await rp.locator("canvas").count(),
    sections: await rp.locator("section[id]").count(),
    errors: rErrors,
  };
  await rp.screenshot({ path: path.join(OUT, "desktop", "reduced-motion.png"), fullPage: true });
  await rctx.close();
}

await browser.close();
fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, (k, v) => (k === "stats" ? v.map((s) => ({ p: s.p, calls: s.calls, tris: s.tris, video: s.video?.readyState })) : v), 2));
