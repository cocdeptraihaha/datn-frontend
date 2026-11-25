/**
 * Full page-load timing breakdown.
 *
 * Usage: node scripts/measure-load.mjs <url> [runs] [keySelector]
 *   url         page to measure, e.g. http://lshop.localhost:3000/
 *   runs        repeat count (default 1); each run uses a fresh browser context
 *   keySelector optional selector that marks "content ready", e.g. a[href*='/products/']
 */
import { chromium } from "playwright";

const target = process.argv[2] ?? "http://lshop.localhost:3000/";
const runs = Math.max(1, Number(process.argv[3] ?? 1));
const keySelector = process.argv[4] ?? "body";

const ms = (value) => (value == null ? "-" : `${Math.round(value)}ms`);
const kb = (bytes) => `${(bytes / 1024).toFixed(0)}KB`;

async function measureOnce(browser, run) {
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.addInitScript(() => {
    window.__longTasks = [];
    window.__lcps = [];
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__longTasks.push({ start: entry.startTime, duration: entry.duration });
      }
    }).observe({ entryTypes: ["longtask"] });
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) window.__lcps.push(entry.startTime);
      }).observe({ entryTypes: ["largest-contentful-paint"] });
    } catch {
      // LCP unsupported in this browser build.
    }
  });

  const start = Date.now();
  await page.goto(target, { waitUntil: "load", timeout: 120000 });
  let keyReady = null;
  try {
    await page.waitForSelector(keySelector, { timeout: 30000 });
    keyReady = Date.now() - start;
  } catch {
    keyReady = null;
  }
  await page.waitForTimeout(3000); // let late chunks / API data arrive

  const data = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0] ?? {};
    const resources = performance.getEntriesByType("resource").map((entry) => ({
      name: entry.name,
      type: entry.initiatorType,
      start: entry.startTime,
      duration: entry.duration,
      ttfb: entry.responseStart ? Math.max(0, entry.responseStart - entry.requestStart) : null,
      transfer: entry.transferSize || entry.encodedBodySize || 0,
    }));
    const paints = {};
    for (const paint of performance.getEntriesByType("paint")) paints[paint.name] = paint.startTime;
    return {
      nav: {
        ttfb: nav.responseStart ?? null,
        html: nav.responseEnd ? nav.responseEnd - nav.responseStart : null,
        domInteractive: nav.domInteractive,
        dcl: nav.domContentLoadedEventEnd,
        load: nav.loadEventEnd,
      },
      fcp: paints["first-contentful-paint"] ?? null,
      lcp: (window.__lcps ?? []).length ? Math.max(...window.__lcps) : null,
      longTasks: window.__longTasks ?? [],
      resources,
    };
  });

  const js = data.resources.filter((r) => r.name.endsWith(".js"));
  const api = data.resources.filter((r) => r.name.includes(":8000/api/"));
  const slowest = [...data.resources]
    .filter((r) => r.type !== "other" || r.duration > 200)
    .sort((a, b) => b.duration - a.duration)
    .slice(0, 8);
  const longTaskTotal = data.longTasks.reduce((sum, task) => sum + task.duration, 0);
  const longestTask = data.longTasks.reduce((max, task) => Math.max(max, task.duration), 0);

  console.log(`\n===== run ${run} :: ${target}`);
  console.log(
    `NAV   ttfb=${ms(data.nav.ttfb)} html=${ms(data.nav.html)} domInteractive=${ms(data.nav.domInteractive)} dcl=${ms(data.nav.dcl)} load=${ms(data.nav.load)}`,
  );
  console.log(`PAINT fcp=${ms(data.fcp)} lcp=${ms(data.lcp)} keyUi(${keySelector})=${ms(keyReady)}`);
  console.log(
    `JS    ${js.length} files, ${kb(js.reduce((s, r) => s + r.transfer, 0))} transfer, max wait=${ms(Math.max(0, ...js.map((r) => r.duration)))}`,
  );
  console.log(
    `API   ${api.length} calls, ${ms(api.reduce((s, r) => s + r.duration, 0))} total, slowest=${api.length ? api.slice().sort((a, b) => b.duration - a.duration)[0].name.replace(/^https?:\/\/[^/]+/, "") + " " + ms(api.slice().sort((a, b) => b.duration - a.duration)[0].duration) : "-"}`,
  );
  console.log(
    `TASKS ${data.longTasks.length} long tasks, ${ms(longTaskTotal)} total, longest=${ms(longestTask)}`,
  );
  console.log("SLOWEST:");
  for (const r of slowest) {
    console.log(
      `  ${ms(r.duration).padStart(8)} start=${ms(r.start).padStart(8)} ttfb=${ms(r.ttfb).padStart(8)} ${kb(r.transfer).padStart(7)} ${r.type.padEnd(10)} ${r.name.replace(/^https?:\/\/[^/]+/, "").slice(0, 90)}`,
    );
  }
  if (api.length) {
    console.log("API DETAIL:");
    for (const r of api.sort((a, b) => b.duration - a.duration)) {
      console.log(
        `  ${ms(r.duration).padStart(8)} start=${ms(r.start).padStart(8)} ${r.name.replace(/^https?:\/\/[^/]+/, "").slice(0, 90)}`,
      );
    }
  }

  await context.close();
}

const browser = await chromium.launch();
for (let run = 1; run <= runs; run += 1) {
  await measureOnce(browser, run);
}
await browser.close();
