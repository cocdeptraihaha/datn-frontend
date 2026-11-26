#!/usr/bin/env node
/**
 * Per-route client JS report for this Next.js app.
 *
 * The production build on Turbopack does not print per-route sizes, so this
 * script reads the build output in `.next` and reports, for every app route,
 * how much client JavaScript the browser downloads for it (raw + gzip).
 *
 * Usage:
 *   node scripts/bundle-report.mjs                       # table for the current build
 *   node scripts/bundle-report.mjs --save base.json      # also write a snapshot
 *   node scripts/bundle-report.mjs --compare base.json   # deltas vs a snapshot
 *   node scripts/bundle-report.mjs --top 20              # only the N heaviest routes
 *
 * Run `npm run build` first; the report always describes the last build.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const NEXT_DIR = path.join(process.cwd(), ".next");
const CHUNK_DIR = path.join(NEXT_DIR, "static", "chunks");

const args = process.argv.slice(2);
const flag = (name) => {
  const index = args.indexOf(name);
  return index === -1 ? undefined : args[index + 1];
};
const savePath = flag("--save");
const comparePath = flag("--compare");
const top = Number(flag("--top") ?? 0);

const fail = (message) => {
  console.error(`✖ ${message}`);
  process.exit(1);
};

if (!fs.existsSync(NEXT_DIR)) fail("Chưa có thư mục .next — chạy `npm run build` trước.");
if (!fs.existsSync(path.join(NEXT_DIR, "BUILD_ID")))
  fail("Đây không phải production build (.next/BUILD_ID không tồn tại) — chạy `npm run build` trước.");

const routeManifestPath = path.join(NEXT_DIR, "app-path-routes-manifest.json");
if (!fs.existsSync(routeManifestPath)) fail("Không tìm thấy app-path-routes-manifest.json trong .next.");
if (!fs.existsSync(CHUNK_DIR)) fail("Không tìm thấy .next/static/chunks.");

const appRoutes = JSON.parse(fs.readFileSync(routeManifestPath, "utf8"));

/** raw/gzip size of a client chunk, cached across routes. */
const chunkCache = new Map();
const chunkInfo = (file) => {
  if (!chunkCache.has(file)) {
    const abs = path.join(CHUNK_DIR, file);
    if (!fs.existsSync(abs)) return null;
    const buffer = fs.readFileSync(abs);
    chunkCache.set(file, { raw: buffer.length, gzip: zlib.gzipSync(buffer).length });
  }
  return chunkCache.get(file) ?? null;
};

const chunkFilesFromHtml = (urlPath) => {
  const relative = urlPath === "/" ? "index.html" : `${urlPath.replace(/^\//, "")}.html`;
  const file = path.join(NEXT_DIR, "server", "app", relative);
  if (!fs.existsSync(file)) return null;
  const html = fs.readFileSync(file, "utf8");
  const files = [...html.matchAll(/src="\/_next\/static\/chunks\/([^"]+\.js)"/g)].map((m) => m[1]);
  return files.length > 0 ? [...new Set(files)] : null;
};

const chunkFilesFromManifest = (appKey) => {
  // appKey looks like "/(app)/admin/orders/page".
  const dir = path.join(NEXT_DIR, "server", "app", appKey.replace(/\/page$/, ""));
  const file = path.join(dir, "page_client-reference-manifest.js");
  if (!fs.existsSync(file)) return null;
  const text = fs.readFileSync(file, "utf8");
  const files = [...text.matchAll(/static\/chunks\/([A-Za-z0-9_.-]+\.js)/g)].map((m) => m[1]);
  return files.length > 0 ? [...new Set(files)] : null;
};

// Static routes are prerendered to HTML, which lists exactly what the browser
// loads for them. Dynamic routes have no HTML, so their client reference
// manifest is combined with the baseline every static route already loads.
const htmlRoutes = new Map();
const manifestRoutes = new Map();
for (const [appKey, urlPath] of Object.entries(appRoutes)) {
  if (urlPath.includes("/_not-found")) continue;
  const htmlFiles = chunkFilesFromHtml(urlPath);
  if (htmlFiles) {
    htmlRoutes.set(urlPath, htmlFiles);
    continue;
  }
  const manifestFiles = chunkFilesFromManifest(appKey);
  if (manifestFiles) manifestRoutes.set(urlPath, manifestFiles);
}

if (htmlRoutes.size === 0) fail("Không đọc được route tĩnh nào từ build.");

/** Chunks every prerendered route loads: framework runtime + shared providers. */
const baselineFiles = [...htmlRoutes.values()].reduce((shared, files) =>
  shared.filter((file) => files.includes(file)),
);

const routes = new Map(htmlRoutes);
for (const [urlPath, files] of manifestRoutes) {
  routes.set(urlPath, [...new Set([...files, ...baselineFiles])]);
}

const measure = (files) => {
  let raw = 0;
  let gzip = 0;
  let chunks = 0;
  for (const file of files) {
    const info = chunkInfo(file);
    if (!info) continue;
    raw += info.raw;
    gzip += info.gzip;
    chunks += 1;
  }
  return { chunks, raw, gzip };
};

const report = {
  generatedAt: new Date().toISOString(),
  routes: {},
  shared: measure(baselineFiles),
};

for (const [urlPath, files] of [...routes.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  report.routes[urlPath] = measure(files);
}

const kb = (bytes) => (bytes / 1024).toFixed(0);
const signed = (deltaBytes) => {
  const sign = deltaBytes > 0 ? "+" : deltaBytes < 0 ? "−" : "±";
  return `${sign}${kb(Math.abs(deltaBytes))} KB`;
};

const snapshot = comparePath ? JSON.parse(fs.readFileSync(comparePath, "utf8")) : null;

if (snapshot) {
  const names = new Set([...Object.keys(snapshot.routes), ...Object.keys(report.routes)]);
  const rows = [...names].map((name) => {
    const before = snapshot.routes[name];
    const after = report.routes[name];
    return { name, before, after };
  });
  rows.sort((a, b) => (b.after?.gzip ?? 0) - (a.after?.gzip ?? 0));

  console.log(`So sánh với ${comparePath} (gzip):\n`);
  console.log(
    "Route".padEnd(48) + "Trước".padStart(8) + "Sau".padStart(9) + "Chênh lệch".padStart(14),
  );
  for (const { name, before, after } of rows) {
    if (!after) {
      console.log(name.padEnd(48) + `${kb(before.gzip)} KB`.padStart(8) + "—".padStart(9) + "  (đã xoá)");
      continue;
    }
    const delta = after.gzip - (before?.gzip ?? 0);
    const beforeLabel = before ? `${kb(before.gzip)} KB` : "mới";
    console.log(
      name.padEnd(48) +
        beforeLabel.padStart(8) +
        `${kb(after.gzip)} KB`.padStart(9) +
        (before ? signed(delta) : "mới").padStart(14),
    );
  }
  console.log(
    `\nBaseline dùng chung: ${snapshot.shared.chunks} chunk, ${kb(snapshot.shared.gzip)} KB → ` +
      `${report.shared.chunks} chunk, ${kb(report.shared.gzip)} KB (gzip)`,
  );
} else {
  const rows = Object.entries(report.routes);
  rows.sort(([, a], [, b]) => b.gzip - a.gzip);
  const shown = top > 0 ? rows.slice(0, top) : rows;
  console.log(`Báo cáo client JS theo route (build ${new Date(fs.statSync(path.join(NEXT_DIR, "BUILD_ID")).mtime).toLocaleString("vi-VN")}):\n`);
  console.log("Route".padEnd(48) + "Chunk".padStart(7) + "Raw".padStart(10) + "Gzip".padStart(10));
  for (const [name, info] of shown) {
    console.log(
      name.padEnd(48) +
        String(info.chunks).padStart(7) +
        `${kb(info.raw)} KB`.padStart(10) +
        `${kb(info.gzip)} KB`.padStart(10),
    );
  }
  console.log(
    `\nBaseline dùng chung (mọi route đều tải): ${report.shared.chunks} chunk, ` +
      `${kb(report.shared.raw)} KB raw / ${kb(report.shared.gzip)} KB gzip`,
  );
}

if (savePath) {
  fs.writeFileSync(savePath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`\nĐã lưu snapshot: ${savePath}`);
}
