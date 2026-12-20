/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS standalone mock server for mock E2E */
const http = require("node:http");

const LISTEN_HOST = process.env.E2E_MOCK_HOST_GUARD_HOST || "127.0.0.1";
const LISTEN_PORT = Number(process.env.E2E_MOCK_HOST_GUARD_PORT || 18302);

const FIXTURE_HOSTS = new Set([
  "demo-shop.localhost",
  "e2emockmock1.localhost",
  "shop-a.localhost",
  "fashion.localhost",
  "tech.localhost",
]);

const HOSTNAME_PATTERN =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

const normalizeHost = (value) => {
  if (typeof value !== "string") return null;
  const host = value.trim().toLowerCase().replace(/\.$/, "");
  return HOSTNAME_PATTERN.test(host) ? host : null;
};

let requests = [];
let guardRequests = 0;
let otherRequests = 0;
let guardCountsByHost = {};

const reset = () => {
  requests = [];
  guardRequests = 0;
  otherRequests = 0;
  guardCountsByHost = {};
};

const record = (entry) => {
  requests.push(entry);
  if (entry.kind === "guard") {
    guardRequests += 1;
    const key = entry.host ?? "invalid";
    guardCountsByHost[key] = (guardCountsByHost[key] || 0) + 1;
    return;
  }
  otherRequests += 1;
};

const sendJson = (res, status, body) => {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(payload),
    "cache-control": "no-store",
  });
  res.end(payload);
};

const noContent = (res, status) => {
  res.writeHead(status, { "cache-control": "no-store" });
  res.end();
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://${LISTEN_HOST}:${LISTEN_PORT}`);
  const method = req.method ?? "GET";

  if (url.pathname === "/__mock/health" && method === "GET") {
    sendJson(res, 200, { ok: true });
    return;
  }

  if (url.pathname === "/__mock/state" && method === "GET") {
    sendJson(res, 200, { requests, guardRequests, otherRequests, guardCountsByHost });
    return;
  }

  if (url.pathname === "/__mock/reset" && method === "POST") {
    reset();
    noContent(res, 204);
    return;
  }

  if (url.pathname === "/api/host-guard" && method === "GET") {
    const host = normalizeHost(url.searchParams.get("host"));
    const status = host && FIXTURE_HOSTS.has(host) ? 204 : 404;
    record({
      kind: "guard",
      method,
      pathname: url.pathname,
      query: Object.fromEntries(url.searchParams),
      host,
      status,
      url: req.url,
    });
    noContent(res, status);
    return;
  }

  record({
    kind: "other",
    method,
    pathname: url.pathname,
    query: Object.fromEntries(url.searchParams),
    host: null,
    status: 404,
    url: req.url,
  });
  sendJson(res, 404, { message: "Unmocked host-guard request" });
});

server.listen(LISTEN_PORT, LISTEN_HOST, () => {
  console.log(`[e2e-mock-host-guard] listening on http://${LISTEN_HOST}:${LISTEN_PORT}`);
});

const shutdown = () => {
  server.close(() => process.exit(0));
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
