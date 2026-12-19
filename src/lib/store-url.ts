import { getRootDomain } from "@/lib/api";

export type StoreUrlOptions = {
  rootDomain?: string;
  port?: string;
  location?: Pick<Location, "port">;
};

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

const stripProtocolAndPath = (value: string): string =>
  value.trim().replace(/^https?:\/\//i, "").split("/")[0];

const splitHostPort = (value: string): { host: string; port?: string } => {
  const normalized = stripProtocolAndPath(value);
  const colonIndex = normalized.lastIndexOf(":");

  if (colonIndex > 0 && /^\d+$/.test(normalized.slice(colonIndex + 1))) {
    return {
      host: normalized.slice(0, colonIndex).toLowerCase(),
      port: normalized.slice(colonIndex + 1),
    };
  }

  return { host: normalized.toLowerCase(), port: undefined };
};

const isLocalHostname = (hostname: string): boolean => {
  const host = hostname.toLowerCase();
  return LOCAL_HOSTS.has(host) || host.endsWith(".localhost");
};

const currentPort = (options?: StoreUrlOptions): string => {
  if (options?.port !== undefined) {
    return options.port;
  }
  if (options?.location && options.location.port) {
    return options.location.port;
  }
  if (typeof window !== "undefined" && window.location?.port) {
    return window.location.port;
  }
  return "";
};

const localPort = (rootPort: string | undefined, options?: StoreUrlOptions): string => {
  if (rootPort) {
    return rootPort;
  }
  return currentPort(options) || "3000";
};

const hostFromServerUrl = (serverStoreUrl?: string | null): string | null => {
  if (!serverStoreUrl) {
    return null;
  }
  try {
    const normalized = serverStoreUrl.includes("://")
      ? serverStoreUrl
      : `http://${serverStoreUrl}`;
    const host = new URL(normalized).hostname.trim().toLowerCase();
    return host || null;
  } catch {
    return null;
  }
};

export const getStoreRootDomain = (rootDomain = getRootDomain()): string =>
  splitHostPort(rootDomain || "").host;

export const getStoreDomainSuffix = (rootDomain = getRootDomain()): string => {
  const host = getStoreRootDomain(rootDomain);
  return host ? `.${host}` : "";
};

export const buildStoreDomain = (slug: string, rootDomain = getRootDomain()): string =>
  `${slug}.${getStoreRootDomain(rootDomain)}`;

export const resolveStoreUrl = (
  slug: string,
  serverStoreUrl?: string | null,
  options?: StoreUrlOptions,
): string => {
  const rootDomain = options?.rootDomain ?? getRootDomain();
  const { host: rootHost, port: rootPort } = splitHostPort(rootDomain || "localhost");
  const serverHost = hostFromServerUrl(serverStoreUrl);
  const host = serverHost ?? `${slug}.${rootHost}`;

  if (isLocalHostname(host)) {
    const port = localPort(rootPort, options);
    return `http://${host}${port ? `:${port}` : ""}`;
  }

  return `https://${host}`;
};

export const buildStoreUrl = (slug: string, options?: StoreUrlOptions): string =>
  resolveStoreUrl(slug, null, options);

export const getStoreUrlPreview = (slug: string, options?: StoreUrlOptions): string =>
  buildStoreUrl(slug.trim() || "ten-cua-hang", options);
