// Photosensitivity check: records the screen (CDP screencast) through an action and writes the
// frames + timestamps, so scripts/flash-analyse.py can count general flashes per second.
// Usage: node scripts/flash-check.mjs [baseUrl] [--tag=before]
// Scenarios: clicking "Book a shoot" from the top, "Skip story", and a fast scroll through the black hole.
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const BASE = args.find((a) => a.startsWith("http")) ?? "http://localhost:3001";
const TAG = args.find((a) => a.startsWith("--tag="))?.split("=")[1] ?? "run";
const OUT = path.resolve("qa/audit", TAG, "flash");

const browser = await chromium.launch({
  executablePath: fs.existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined,
  args: ["--enable-gpu", "--ignore-gpu-blocklist", "--use-angle=vulkan", "--enable-features=Vulkan"],
});

async function record(name, setup, action, ms) {
  const dir = path.join(OUT, name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(`${BASE}/?debug`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => { const l = document.querySelector('[aria-label="Loading"]'); return !l || +getComputedStyle(l).opacity < 0.05; }, null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(4500);
  await setup(page);
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async (f) => {
    frames.push({ t: f.metadata.timestamp, data: f.data });
    await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 50, maxWidth: 320, maxHeight: 180, everyNthFrame: 1 });
  await page.waitForTimeout(300);
  await action(page);
  await page.waitForTimeout(ms);
  await cdp.send("Page.stopScreencast");
  const t0 = frames[0]?.t ?? 0;
  frames.forEach((f, i) => fs.writeFileSync(path.join(dir, `${String(i).padStart(4, "0")}_${Math.round((f.t - t0) * 1000)}.jpg`), Buffer.from(f.data, "base64")));
  console.log(name, frames.length, "frames");
  await page.close();
}

const clickText = (re) => async (page) => {
  const el = page.locator("a, button").filter({ hasText: re }).first();
  await el.click();
};

await record("book-cta", async () => {}, clickText(/book a shoot/i), 4000);
await record("skip-story", async () => {}, clickText(/skip story/i), 4000);
await record(
  "hole-fast-scroll",
  async (page) => {
    await page.evaluate(() => window.__journeyGoTo(0.326));
    await page.evaluate(() => (window.__journey.freeze = false));
    await page.waitForTimeout(1500);
    await page.mouse.move(640, 360);
  },
  async (page) => {
    for (let i = 0; i < 40; i++) {
      await page.mouse.wheel(0, 160);
      await page.waitForTimeout(40);
    }
  },
  3500,
);
// Scrubbing back and forth across the pass-through flash (worst case for the white-out).
await record(
  "hole-scrub",
  async (page) => {
    await page.evaluate(() => window.__journeyGoTo(0.3445));
    await page.evaluate(() => (window.__journey.freeze = false));
    await page.waitForTimeout(1500);
    await page.mouse.move(640, 360);
  },
  async (page) => {
    for (let i = 0; i < 12; i++) {
      await page.mouse.wheel(0, i % 2 ? -260 : 260);
      await page.waitForTimeout(160);
    }
  },
  1500,
);
await browser.close();
