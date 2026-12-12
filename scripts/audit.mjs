// Full-site audit sweep: screenshots at even progress points and every chapter boundary on
// four viewports, fixed-UI overlap checks, LCP / CLS / long tasks, and real scroll pacing
// (wheel, keyboard, flick, reverse) with per-chapter frame times.
// Usage: node scripts/audit.mjs [baseUrl] [--tag=before] [--only=1920,390] [--no-pacing]
// Runs headless Chrome on the real GPU (Vulkan) when available, so frame times are real.
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const BASE = args.find((a) => a.startsWith("http")) ?? "http://localhost:3001";
const TAG = args.find((a) => a.startsWith("--tag="))?.split("=")[1] ?? "run";
const only = (args.find((a) => a.startsWith("--only="))?.split("=")[1] ?? "").split(",").filter(Boolean);
const PACING = !args.includes("--no-pacing");
const OUT = path.resolve("qa/audit", TAG);
fs.mkdirSync(OUT, { recursive: true });

const VIEWPORTS = {
  "1920": { width: 1920, height: 1080 },
  "1440": { width: 1440, height: 900 },
  "820": { width: 820, height: 1180, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  "390": { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
};
const CHAPTERS = [["call", 0], ["arrive", 0.09], ["moment", 0.18], ["craft", 0.3], ["drop", 0.64], ["proof", 0.76], ["book", 0.97]];
const chapterAt = (p) => CHAPTERS.reduce((c, x) => (p >= x[1] ? x[0] : c), "call");
const EVEN = Array.from({ length: 11 }, (_, i) => i / 10);
const BOUNDARIES = [0.09, 0.18, 0.3, 0.3375, 0.349, 0.427, 0.54, 0.64, 0.76, 0.87, 0.97];
const POINTS = [...new Set([...EVEN, ...BOUNDARIES].map((p) => +p.toFixed(4)))].sort((a, b) => a - b);
// Fixed UI that must not overlap each other.
const UI = {
  nav: "header, nav",
  book: "a[href*='contact'], a:has-text('Book a shoot')",
  whatsapp: "a[href*='wa.me'], a[href*='whatsapp']",
};

const browser = await chromium.launch({
  executablePath: fs.existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined,
  args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=vulkan", "--enable-features=Vulkan", "--autoplay-policy=no-user-gesture-required"],
});

const OBSERVE = () => {
  window.__audit = { lcp: 0, cls: 0, shifts: [], longTasks: [], frames: [] };
  new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__audit.lcp = e.startTime))).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((l) =>
    l.getEntries().forEach((e) => {
      if (e.hadRecentInput) return;
      window.__audit.cls += e.value;
      window.__audit.shifts.push({ t: Math.round(e.startTime), v: +e.value.toFixed(4), nodes: (e.sources || []).map((s) => s.node?.className?.toString?.().slice(0, 60) || s.node?.nodeName) });
    }),
  ).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__audit.longTasks.push({ t: Math.round(e.startTime), d: Math.round(e.duration) }))).observe({ type: "longtask", buffered: true });
};

const report = { base: BASE, tag: TAG, when: new Date().toISOString(), viewports: {} };

async function overlaps(page) {
  return page.evaluate((UI) => {
    const vis = (el) => {
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return s.visibility !== "hidden" && +s.opacity > 0.05 && r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight ? r : null;
    };
    const boxes = {};
    for (const [k, sel] of Object.entries(UI)) {
      let els = [];
      try { els = [...document.querySelectorAll(sel.split(", a:has-text")[0])]; } catch { /* ignore */ }
      if (k === "book") els = [...document.querySelectorAll("a, button")].filter((e) => /book a shoot/i.test(e.textContent || ""));
      boxes[k] = els.map(vis).filter(Boolean).map((r) => [r.left, r.top, r.right, r.bottom].map(Math.round));
    }
    const hits = [];
    const keys = Object.keys(boxes);
    for (let i = 0; i < keys.length; i++)
      for (let j = i + 1; j < keys.length; j++)
        for (const a of boxes[keys[i]]) for (const b of boxes[keys[j]]) if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) hits.push(`${keys[i]}×${keys[j]}`);
    const ow = document.documentElement.scrollWidth > innerWidth + 1 ? document.documentElement.scrollWidth : 0;
    return { book: boxes.book.length, whatsapp: boxes.whatsapp.length, hits, overflowX: ow };
  }, UI);
}

for (const [name, vp] of Object.entries(VIEWPORTS)) {
  if (only.length && !only.includes(name)) continue;
  const dir = path.join(OUT, name);
  fs.mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch, deviceScaleFactor: vp.deviceScaleFactor ?? 1 });
  await ctx.addInitScript(OBSERVE);
  const page = await ctx.newPage();
  const consoleMsgs = [];
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && !/hmr|WebSocket|Download the React DevTools/i.test(m.text()) && consoleMsgs.push(`${m.type()}: ${m.text().slice(0, 240)}`));
  page.on("pageerror", (e) => consoleMsgs.push(`pageerror: ${String(e).slice(0, 240)}`));
  const requests = [];
  page.on("response", async (r) => {
    const len = +(r.headers()["content-length"] || 0);
    requests.push({ url: r.url().replace(BASE, ""), status: r.status(), type: r.request().resourceType(), kb: Math.round(len / 1024) });
  });
  page.on("requestfailed", (r) => consoleMsgs.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));

  const t0 = Date.now();
  await page.goto(`${BASE}/?debug`, { waitUntil: "domcontentloaded" });
  // Loader gone = story visible.
  await page.waitForFunction(() => { const l = document.querySelector('[aria-label="Loading"]'); return !l || +getComputedStyle(l).opacity < 0.05; }, null, { timeout: 30000 }).catch(() => {});
  const loaderMs = Date.now() - t0;
  await page.waitForTimeout(1500);
  const gl = await page.evaluate(() => { const g = document.createElement("canvas").getContext("webgl2"); const e = g?.getExtension("WEBGL_debug_renderer_info"); return g ? g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER) : "none"; });
  const vr = { gl, loaderMs, points: [], console: consoleMsgs, requests };

  for (const p of POINTS) {
    await page.evaluate((p) => window.__journeyGoTo?.(p), p);
    await page.waitForTimeout(p > 0.32 && p < 0.35 ? 2600 : 1600);
    const file = `${String(p.toFixed(4)).replace(".", "_")}.jpg`;
    await page.screenshot({ path: path.join(dir, file), type: "jpeg", quality: 68 });
    const ui = await overlaps(page);
    const stats = await page.evaluate(() => ({ fps: window.__journeyStats?.fps, calls: window.__journeyStats?.calls, tris: window.__journeyStats?.tris, title: document.title, canvases: document.querySelectorAll("canvas").length, videosPlaying: [...document.querySelectorAll("video")].filter((v) => !v.paused).length, videos: document.querySelectorAll("video").length }));
    vr.points.push({ p, chapter: chapterAt(p), file: `${name}/${file}`, ...ui, ...stats });
  }
  // Below the story: contact + footer.
  await page.evaluate(() => window.__journeyGoTo?.(1));
  await page.waitForTimeout(800);
  await page.evaluate(() => document.getElementById("contact")?.scrollIntoView());
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(dir, "contact.jpg"), type: "jpeg", quality: 68 });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(dir, "footer.jpg"), type: "jpeg", quality: 68 });
  vr.vitals = await page.evaluate(() => ({ lcp: Math.round(window.__audit.lcp), cls: +window.__audit.cls.toFixed(4), shifts: window.__audit.shifts.slice(0, 12), longTasks: window.__audit.longTasks.length, longest: Math.max(0, ...window.__audit.longTasks.map((t) => t.d)), heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null }));
  await page.close();

  // ── Pacing: real input on a fresh page (not frozen) ──
  if (PACING && (name === "1440" || name === "390")) {
    const pg = await ctx.newPage();
    pg.on("pageerror", (e) => consoleMsgs.push(`pageerror(pacing): ${String(e).slice(0, 240)}`));
    await pg.goto(`${BASE}/?debug`, { waitUntil: "domcontentloaded" });
    await pg.waitForFunction(() => { const l = document.querySelector('[aria-label="Loading"]'); return !l || +getComputedStyle(l).opacity < 0.05; }, null, { timeout: 30000 }).catch(() => {});
    await pg.waitForTimeout(4000); // intro
    await pg.evaluate(() => {
      const a = (window.__pace = { samples: [] });
      let last = performance.now();
      const loop = (now) => {
        a.samples.push([Math.round(now), +(now - last).toFixed(1), +window.__journey.current.toFixed(5), +window.__journey.target.toFixed(5)]);
        last = now;
        a.raf = requestAnimationFrame(loop);
      };
      a.raf = requestAnimationFrame(loop);
    });
    const mark = async (label) => pg.evaluate((l) => window.__pace.samples.push(["mark", l]), label);
    await pg.mouse.move(vp.width / 2, vp.height / 2);
    const steady = async (dy, seconds) => {
      const n = Math.round(seconds * 20);
      for (let i = 0; i < n; i++) {
        if (vp.hasTouch) await pg.evaluate((dy) => window.scrollBy(0, dy), dy);
        else await pg.mouse.wheel(0, dy);
        await pg.waitForTimeout(50);
      }
    };
    // A "normal" steady scroll: 100 px every 50 ms (2000 px/s) until the end of the story.
    await mark("steady-down");
    for (let i = 0; i < 90; i++) {
      await steady(100, 1);
      const p = await pg.evaluate(() => window.__journey.current);
      if (p > 0.995) break;
    }
    await pg.waitForTimeout(1500);
    await mark("steady-up");
    for (let i = 0; i < 90; i++) {
      await steady(-100, 1);
      const p = await pg.evaluate(() => window.__journey.current);
      if (p < 0.005) break;
    }
    await pg.waitForTimeout(1500);
    // A single hard flick at the start of each chapter: how far does one gesture carry?
    const flicks = [];
    for (const [ch, start] of CHAPTERS.slice(0, 6)) {
      await pg.evaluate((p) => window.__journeyGoTo(p), start + 0.005);
      await pg.evaluate(() => (window.__journey.freeze = false));
      await pg.waitForTimeout(900);
      const before = await pg.evaluate(() => window.__journey.current);
      if (vp.hasTouch) await pg.evaluate(() => window.scrollBy({ top: innerHeight * 3, behavior: "smooth" }));
      else for (let i = 0; i < 8; i++) { await pg.mouse.wheel(0, 400); await pg.waitForTimeout(16); }
      await pg.waitForTimeout(2500);
      const after = await pg.evaluate(() => window.__journey.current);
      flicks.push({ chapter: ch, from: +before.toFixed(4), to: +after.toFixed(4), skippedInto: chapterAt(after) });
    }
    // Keyboard: PageDown x3 and Space from Call.
    await pg.evaluate(() => window.__journeyGoTo(0.01));
    await pg.evaluate(() => (window.__journey.freeze = false));
    await pg.waitForTimeout(800);
    const kb = [];
    for (const key of ["PageDown", "PageDown", "Space", "ArrowDown", "End", "Home"]) {
      await pg.keyboard.press(key);
      await pg.waitForTimeout(1500);
      kb.push([key, +(await pg.evaluate(() => window.__journey.current)).toFixed(4)]);
    }
    const samples = await pg.evaluate(() => { cancelAnimationFrame(window.__pace.raf); return window.__pace.samples; });
    // Summarise steady runs per chapter: time spent, frame intervals, biggest per-frame jump in p.
    const summarise = (fromMark, toMark) => {
      const i0 = samples.findIndex((s) => s[0] === "mark" && s[1] === fromMark);
      const i1 = toMark ? samples.findIndex((s) => s[0] === "mark" && s[1] === toMark) : samples.length;
      const seg = samples.slice(i0 + 1, i1).filter((s) => s[0] !== "mark");
      const per = {};
      for (let i = 1; i < seg.length; i++) {
        const [t, dt, cur] = seg[i];
        const ch = chapterAt(cur);
        const c = (per[ch] ??= { ms: 0, frames: 0, slow: 0, worst: 0, maxJump: 0, dts: [] });
        c.ms += dt; c.frames++; c.dts.push(dt);
        if (dt > 20) c.slow++;
        c.worst = Math.max(c.worst, dt);
        c.maxJump = Math.max(c.maxJump, Math.abs(cur - seg[i - 1][2]));
      }
      for (const c of Object.values(per)) {
        c.dts.sort((a, b) => a - b);
        c.fps = Math.round(1000 / c.dts[Math.floor(c.dts.length / 2)]);
        c.p95ms = c.dts[Math.floor(c.dts.length * 0.95)];
        c.seconds = +(c.ms / 1000).toFixed(1);
        c.slowPct = Math.round((c.slow / c.frames) * 100);
        c.maxJump = +c.maxJump.toFixed(4);
        delete c.dts; delete c.ms; delete c.slow;
      }
      return per;
    };
    vr.pacing = { down: summarise("steady-down", "steady-up"), up: summarise("steady-up"), flicks, keyboard: kb };
    fs.writeFileSync(path.join(dir, "pacing-samples.json"), JSON.stringify(samples));
    await pg.close();
  }
  await ctx.close();
  report.viewports[name] = vr;
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 1));
  console.log(`${name}: loader ${loaderMs} ms, lcp ${vr.vitals.lcp}, cls ${vr.vitals.cls}, long tasks ${vr.vitals.longTasks}, console ${consoleMsgs.length}`);
}
await browser.close();
