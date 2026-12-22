import axios, { type AxiosAdapter } from "axios";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getApiBaseUrl } from "@/lib/api";
afterEach(() => {
  vi.restoreAllMocks();
});

describe("API request errors", () => {
  it.each([
    { path: "/auth/login", status: 422, expectLogged: false },
    { path: "/auth/login", status: 500, expectLogged: true },
    { path: "/auth/register", status: 422, expectLogged: true },
  ])(
    "handles $path with status $status",
    async ({ path, status, expectLogged }) => {
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const adapter: AxiosAdapter = async (config) => {
        throw {
          config,
          response: { status, data: { message: "validation" } },
        };
      };

      await expect(
        axios.post(getApiBaseUrl() + path, {}, { adapter }),
      ).rejects.toMatchObject({
        response: { status },
      });

      if (expectLogged) {
        expect(consoleError).toHaveBeenCalled();
      } else {
        expect(consoleError).not.toHaveBeenCalled();
      }
    },
  );
});
