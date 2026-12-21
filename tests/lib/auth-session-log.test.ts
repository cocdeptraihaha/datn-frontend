import { afterEach, describe, expect, it, vi } from "vitest";
import axios, { AxiosError, type AxiosAdapter } from "axios";
import { getApiBaseUrl } from "@/lib/api";

const cases = [
  { path: "/auth/login", status: 401, logs: false },
  { path: "/auth/register", status: 401, logs: false },
  { path: "/auth/login", status: 500, logs: true },
  { path: "/", status: 401, logs: true },
];

describe("auth session error logging", () => {
  afterEach(() => { history.replaceState({}, "", "/"); vi.restoreAllMocks(); });

  it.each(cases)("$path $status logs=$logs", async ({ path, status, logs }) => {
    history.replaceState({}, "", path);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const adapter: AxiosAdapter = async (config) => {
      throw new AxiosError("failed", "ERR_BAD_RESPONSE", config, undefined, { status, statusText: "error", headers: {}, config, data: {} });
    };
    await expect(axios.get(`${getApiBaseUrl()}/auth/me`, { adapter, headers: { Authorization: "Bearer fixture" } })).rejects.toMatchObject({ response: { status } });
    expect(log.mock.calls.length > 0).toBe(logs);
  });

  it("logs other endpoint on /auth/login", async () => {
    history.replaceState({}, "", "/auth/login");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const adapter: AxiosAdapter = async (config) => {
      throw new AxiosError("failed", "ERR_BAD_RESPONSE", config, undefined, { status: 401, statusText: "error", headers: {}, config, data: {} });
    };
    await expect(axios.get(`${getApiBaseUrl()}/auth/other`, { adapter, headers: { Authorization: "Bearer fixture" } })).rejects.toMatchObject({ response: { status: 401 } });
    expect(log.mock.calls.length > 0).toBe(true);
  });
});
