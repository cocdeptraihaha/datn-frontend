import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import type { Mock } from "vitest";
import { QueryClientProvider } from "@tanstack/react-query";
import api from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { createTestQueryClient } from "../support/test-utils";
import { useAccessContextQuery, useAuthMeQuery } from "@/lib/auth-queries";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn() },
}));

const getRequest = api.get as unknown as Mock;

const makeWrapper = () => {
  const queryClient = createTestQueryClient();
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, Wrapper };
};

describe("auth queries", () => {
  beforeEach(() => {
    getRequest.mockReset();
  });

  it("loads the current session under the auth key", async () => {
    getRequest.mockResolvedValue({ data: { data: { id: 1 } } });
    const { queryClient, Wrapper } = makeWrapper();

    const { result } = renderHook(() => useAuthMeQuery(), { wrapper: Wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getRequest).toHaveBeenCalledWith("/auth/me");
    expect(queryClient.getQueryData(queryKeys.authMe)).toEqual({ data: { id: 1 } });
  });

  it("does not fetch the session when disabled", () => {
    const { Wrapper } = makeWrapper();

    const { result } = renderHook(() => useAuthMeQuery(false), { wrapper: Wrapper });

    expect(result.current.fetchStatus).toBe("idle");
    expect(getRequest).not.toHaveBeenCalled();
  });

  it("loads admin access context under its own key", async () => {
    getRequest.mockResolvedValue({ data: { data: { tenant: "tenant-a" } } });
    const { queryClient, Wrapper } = makeWrapper();

    const { result } = renderHook(() => useAccessContextQuery(), { wrapper: Wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getRequest).toHaveBeenCalledWith("/admin/access-context");
    expect(queryClient.getQueryData(queryKeys.accessContext)).toEqual({
      data: { tenant: "tenant-a" },
    });
  });
});
