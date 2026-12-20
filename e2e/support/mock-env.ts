const parsePort = (value: string | undefined, fallback: number) => {
  const port = Number(value);
  return Number.isInteger(port) && port > 0 && port <= 65535 ? port : fallback;
};

export const MOCK_APP_PORT = parsePort(process.env.E2E_MOCK_APP_PORT, 18300);
export const MOCK_APP_ORIGIN = `http://localhost:${MOCK_APP_PORT}`;
export const MOCK_PLATFORM_ORIGIN = `http://platform.localhost:${MOCK_APP_PORT}`;
export const MOCK_API_PORT = parsePort(process.env.E2E_MOCK_API_PORT, 18301);
export const MOCK_API_ORIGIN = `http://127.0.0.1:${MOCK_API_PORT}/api`;
export const MOCK_PROVINCES_ORIGIN = `http://127.0.0.1:${MOCK_API_PORT}/provinces-api`;

export const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const MOCK_API_PREFIX = escapeRegExp(MOCK_API_ORIGIN);

export const mockApiRoute = (path: string) =>
  new RegExp(`^${MOCK_API_PREFIX}${escapeRegExp(path)}(?:\\?.*)?$`);

export const MOCK_PROVINCES_ROUTE = new RegExp(`^${escapeRegExp(MOCK_PROVINCES_ORIGIN)}/`);
