const RESERVED_SHOP_LABELS = ["www", "api", "platform", "ipn-sandbox"] as const;

const HOSTNAME_PATTERN =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

const hostGuardTimeout = (endpoint: URL) =>
  process.env.NODE_ENV === "development" &&
  ["localhost", "127.0.0.1", "[::1]"].includes(endpoint.hostname) &&
  endpoint.port === "8000"
    ? 5_000
    : 2_000;

export type HostHeaderParts = {
  hostname: string;
  port: string;
};

export type ShopHostCheckResult = "known" | "unknown" | "unavailable";

const stripTrailingDot = (value: string) => value.replace(/\.$/, "");

export const splitHostHeader = (value: string | null | undefined): HostHeaderParts => {
  const raw = (value ?? "").trim().toLowerCase();

  if (raw === "") {
    return { hostname: "", port: "" };
  }

  if (raw.startsWith("[")) {
    const closing = raw.indexOf("]");

    if (closing === -1) {
      return { hostname: "", port: "" };
    }

    const hostname = raw.slice(0, closing + 1);
    const rest = raw.slice(closing + 1);

    if (rest === "") {
      return { hostname, port: "" };
    }

    if (rest.startsWith(":")) {
      const port = rest.slice(1);

      return /^\d{1,5}$/.test(port) && Number(port) <= 65535
        ? { hostname, port }
        : { hostname: "", port: "" };
    }

    return { hostname: "", port: "" };
  }

  const lastColon = raw.lastIndexOf(":");

  if (lastColon > 0 && raw.indexOf(":") === lastColon) {
    const port = raw.slice(lastColon + 1);

    if (!/^\d{1,5}$/.test(port) || Number(port) > 65535) {
      return { hostname: "", port: "" };
    }

    return {
      hostname: stripTrailingDot(raw.slice(0, lastColon)),
      port,
    };
  }

  if (raw.includes(":")) {
    return { hostname: "", port: "" };
  }

  return { hostname: stripTrailingDot(raw), port: "" };
};

export const normalizeHostname = (value: string | null | undefined): string => {
  const host = stripTrailingDot((value ?? "").trim().toLowerCase());

  return host && HOSTNAME_PATTERN.test(host) ? host : "";
};

export const normalizeConfiguredDomain = (
  value: string | null | undefined,
  fallback: string,
): string => {
  const raw = stripTrailingDot((value ?? "").trim().toLowerCase());

  return raw || fallback;
};

export const isReservedShopHost = (hostname: string, root: string): boolean =>
  RESERVED_SHOP_LABELS.some((label) => hostname === `${label}.${root}`);

export const isShopHostname = (
  hostname: string,
  root: string,
  platform: string,
): boolean =>
  hostname.endsWith(`.${root}`) &&
  hostname !== root &&
  hostname !== `www.${root}` &&
  hostname !== platform &&
  !isReservedShopHost(hostname, root) &&
  normalizeHostname(hostname) === hostname;

export const hostLikePathSegment = (pathname: string): string => {
  const first = pathname.split("/").find((segment) => segment !== "") ?? "";

  if (first === "") {
    return "";
  }

  let decoded = first;

  try {
    decoded = decodeURIComponent(first);
  } catch {
    return "";
  }

  const candidate = stripTrailingDot(decoded.trim().toLowerCase());

  return candidate !== "" && candidate.includes(".") ? candidate : "";
};

export const looksLikeHostPath = (pathname: string): boolean =>
  hostLikePathSegment(pathname) !== "";

export const buildHostGuardUrl = (shopHost: string): URL | null => {
  const configured = (process.env.BACKEND_API_URL ?? "").trim();

  if (configured === "") {
    return null;
  }

  let base: URL;

  try {
    base = new URL(configured);
  } catch {
    return null;
  }

  if (
    (base.protocol !== "http:" && base.protocol !== "https:") ||
    base.username !== "" ||
    base.password !== "" ||
    base.search !== "" ||
    base.hash !== ""
  ) {
    return null;
  }

  const host = normalizeHostname(shopHost);

  if (host === "") {
    return null;
  }

  const basePath = base.pathname.replace(/\/+$/, "");
  const endpoint = new URL(`${base.origin}${basePath}/host-guard`);
  endpoint.searchParams.set("host", host);

  return endpoint;
};

export const checkShopHost = async (shopHost: string): Promise<ShopHostCheckResult> => {
  const endpoint = buildHostGuardUrl(shopHost);

  if (endpoint === null) {
    console.error("[host-guard] BACKEND_API_URL is missing or invalid");
    return "unavailable";
  }

  const signal =
    typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
      ? AbortSignal.timeout(hostGuardTimeout(endpoint))
      : undefined;

  try {
    const response = await fetch(endpoint.toString(), {
      method: "GET",
      cache: "no-store",
      credentials: "omit",
      redirect: "manual",
      headers: { Accept: "application/json" },
      signal,
    });

    try {
      await response.body?.cancel();
    } catch {
      // The status below is all this check needs.
    }

    if (response.status === 204) {
      return "known";
    }

    if (response.status === 404) {
      return "unknown";
    }

    console.error(`[host-guard] unexpected backend status ${response.status}`);

    return "unavailable";
  } catch (error) {
    console.error("[host-guard] backend check failed", error);
    return "unavailable";
  }
};

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

export const buildRootOrigin = (protocol: string, root: string, port: string): string => {
  const safeProtocol = protocol === "https:" ? "https:" : "http:";
  const safePort = port ? `:${port}` : "";

  return `${safeProtocol}//${root}${safePort}`;
};

const renderStandalonePage = (
  title: string,
  heading: string,
  message: string,
  rootOrigin: string,
  retry = false,
): string => {
  const href = `${rootOrigin.replace(/\/+$/, "")}/`;

  return `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)}</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f8fafc;color:#0f172a;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:32rem;margin:1.5rem;padding:2rem;border-radius:1rem;background:#fff;box-shadow:0 10px 30px rgba(15,23,42,.08);text-align:center}
h1{margin:0 0 .75rem;font-size:1.5rem}
p{margin:0 0 1.5rem;line-height:1.6;color:#475569}
a{display:inline-flex;align-items:center;min-height:44px;margin:0 8px 8px 0;flex-wrap:wrap;padding:.65rem 1.1rem;border-radius:.6rem;background:#0f172a;color:#fff;text-decoration:none;font-weight:600}
</style>
</head>
<body>
<main>
<h1>${escapeHtml(heading)}</h1>
<p>${escapeHtml(message)}</p>
${retry ? '<a href="">Thử lại</a>' : ""}
<a href="${escapeHtml(href)}">Về trang chủ</a>
</main>
</body>
</html>`;
};

export const standaloneNotFoundHtml = (rootOrigin: string): string =>
  renderStandalonePage(
    "Không tìm thấy cửa hàng",
    "Cửa hàng không tồn tại",
    "Địa chỉ bạn truy cập chưa được đăng ký hoặc chưa được gán cho cửa hàng nào. Vui lòng kiểm tra lại địa chỉ hoặc quay về trang chủ.",
    rootOrigin,
  );

export const standaloneUnavailableHtml = (rootOrigin: string): string =>
  renderStandalonePage(
    "Cửa hàng tạm thời không khả dụng",
    "Chưa thể kiểm tra cửa hàng",
    "Hệ thống chưa thể xác minh cửa hàng lúc này. Vui lòng thử lại sau ít phút.",
    rootOrigin,
    true,
  );
