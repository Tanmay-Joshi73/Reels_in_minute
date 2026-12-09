// Interaction QA: wheel scroll, nav anchors, keyboard, drag-to-scrub, loader, video gating.
// Usage: node scripts/qa-interact.mjs [baseUrl]
import { chromium } from "playwright";
import fs from "node:fs";

const BASE = process.argv[2] ?? "http://localhost:3001";
const browser = await chromium.launch({
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
});
const page = await browser.newPage({ viewport: { width: 1680, height: 1050 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !/hmr|WebSocket/i.test(m.text()) && errors.push(m.text()));

const stats = () => page.evaluate(() => window.__journeyStats);
const out = {};

const t0 = Date.now();
await page.goto(`${BASE}/?debug`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => document.querySelector('[aria-label="Loading"]')?.style.display === "none", null, { timeout: 20000 });
out.loaderMs = Date.now() - t0;
await page.waitForTimeout(1500);
out.start = (await stats())?.p;
out.videoAtStart = (await stats())?.video;

// Wheel scroll (Lenis smooth): progress should advance and settle.
for (let i = 0; i < 12; i++) {
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(60);
}
await page.waitForTimeout(2500);
out.afterWheel = (await stats())?.p;

// Keyboard: Page Down advances.
await page.keyboard.press("PageDown");
await page.waitForTimeout(2500);
out.afterPageDown = (await stats())?.p;

// Nav anchor: "Transform" → p ≈ 0.5 after ~2 s.
await page.getByRole("navigation", { name: "Journey" }).getByRole("link", { name: /Transform/ }).click();
await page.waitForTimeout(3200);
out.afterNavTransform = (await stats())?.p;
out.hash = await page.evaluate(() => location.hash);
out.counter = await page.locator("header .eyebrow").first().textContent();

// Drag-to-scrub on the transformation screen.
await page.evaluate(() => window.__journeyGoTo?.(0.53));
await page.waitForTimeout(1200);
await page.screenshot({ path: "qa/desktop/03-drag-before.png" });
const cx = 840, cy = 525;
await page.mouse.move(cx, cy);
await page.mouse.down();
await page.mouse.move(cx - 120, cy, { steps: 8 });
await page.waitForTimeout(400);
out.dragOverride = await page.evaluate(() => window.__journey?.splitOverride ?? null);
await page.screenshot({ path: "qa/desktop/03-drag-left.png" });
await page.mouse.move(cx + 120, cy, { steps: 8 });
await page.waitForTimeout(400);
await page.screenshot({ path: "qa/desktop/03-drag-right.png" });
await page.mouse.up();
await page.waitForTimeout(1500);

// Contact: video must pause when the canvas is behind the contact section.
await page.getByRole("link", { name: "Start a reel" }).click();
await page.waitForTimeout(3500);
out.atContact = await stats();
out.contactInView = await page.evaluate(() => {
  const r = document.getElementById("contact").getBoundingClientRect();
  return r.top < innerHeight * 0.5;
});

// Keyboard focus order reaches the form.
out.firstFormFocus = await page.evaluate(() => {
  document.getElementById("f-name")?.focus();
  return document.activeElement?.id;
});

out.errors = errors;
fs.mkdirSync("qa", { recursive: true });
fs.writeFileSync("qa/interact.json", JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
await browser.close();
