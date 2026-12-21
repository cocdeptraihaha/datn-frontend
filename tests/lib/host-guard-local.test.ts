import { afterEach, expect, it, vi } from "vitest";
import { checkShopHost } from "@/lib/host-guard";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("selects local checkout timeout by backend port", async () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
  const timeout = vi.spyOn(AbortSignal, "timeout");
  vi.stubEnv("BACKEND_API_URL", "http://localhost:8000/api");
  await checkShopHost("fixture.localhost");
  expect(timeout).toHaveBeenLastCalledWith(5000);
  vi.stubEnv("BACKEND_API_URL", "http://localhost:18000/api");
  await checkShopHost("fixture.localhost");
  expect(timeout).toHaveBeenLastCalledWith(2000);
});
