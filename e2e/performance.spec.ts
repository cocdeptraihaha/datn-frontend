import { expect, test } from "@playwright/test";

test.skip(process.env.E2E_PERF !== "1", "Set E2E_PERF=1 with real backend/frontend servers.");

test("collect Core Web Vitals on the tenant storefront", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });

  const metrics = await page.evaluate(async () => {
    let lcp = 0;
    let cls = 0;

    const lcpObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        lcp = entry.startTime;
      }
    });
    const clsObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & { value?: number; hadRecentInput?: boolean };
        if (!shift.hadRecentInput) {
          cls += shift.value ?? 0;
        }
      }
    });

    lcpObserver.observe({ type: "largest-contentful-paint", buffered: true });
    clsObserver.observe({ type: "layout-shift", buffered: true });

    await new Promise((resolve) => setTimeout(resolve, 2_000));

    const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const paint = performance.getEntriesByType("paint").find((entry) => entry.name === "first-contentful-paint");

    lcpObserver.disconnect();
    clsObserver.disconnect();

    return {
      ttfb: navigation?.responseStart ?? 0,
      fcp: paint?.startTime ?? 0,
      lcp,
      cls,
    };
  });

  await page.evaluate(() => {
    const state = { durations: [] as number[] };
    (window as unknown as { __puckEventDurations: number[] }).__puckEventDurations = state.durations;
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const event = entry as PerformanceEntry & { interactionId?: number; duration: number };
        if (event.interactionId) {
          state.durations.push(event.duration);
        }
      }
    });

    observer.observe({ type: "event", buffered: true });
  });

  await page.getByTitle("Giỏ hàng").click();
  await expect(page.getByText("Giỏ hàng của bạn")).toBeVisible();
  await page.waitForTimeout(500);

  const maxEventDuration = await page.evaluate(() => {
    const observed = (window as unknown as { __puckEventDurations?: number[] }).__puckEventDurations ?? [];
    const entries = performance.getEntriesByType("event") as Array<PerformanceEntry & { duration: number }>;
    const durations = [...observed, ...entries.map((entry) => entry.duration)];

    return durations.length > 0 ? Math.max(...durations) : null;
  });

  console.log(JSON.stringify({ ...metrics, maxEventDuration }, null, 2));

  expect(metrics.ttfb).toBeGreaterThan(0);
  expect(metrics.lcp).toBeGreaterThan(0);
  expect(metrics.lcp).toBeLessThanOrEqual(2_500);
  expect(metrics.cls).toBeLessThanOrEqual(0.1);
});
