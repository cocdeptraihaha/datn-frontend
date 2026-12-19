import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { Mock } from "vitest";
import { QueryClientProvider } from "@tanstack/react-query";
import api from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { createTestQueryClient } from "../support/test-utils";
import { useSuperadminInvalidate, useSuperadminListQuery } from "@/lib/superadmin-queries";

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

describe("superadmin queries", () => {
  beforeEach(() => {
    getRequest.mockReset();
  });

  it("loads a superadmin list with its params", async () => {
    getRequest.mockResolvedValue({ data: { data: [{ id: 1 }] } });
    const { queryClient, Wrapper } = makeWrapper();

    const { result } = renderHook(
      () => useSuperadminListQuery("tenants", { page: 2 }),
      { wrapper: Wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getRequest).toHaveBeenCalledWith("/superadmin/tenants", {
      params: { page: 2 },
    });
    expect(queryClient.getQueryData(queryKeys.superadminList("tenants", { page: 2 }))).toBeDefined();
  });

  it("invalidates every superadmin list for a resource", async () => {
    const { queryClient, Wrapper } = makeWrapper();
    queryClient.setQueryData(queryKeys.superadminList("tenants", { page: 1 }), { data: [] });

    const { result } = renderHook(() => useSuperadminInvalidate(), { wrapper: Wrapper });

    act(() => result.current("tenants"));

    await waitFor(() =>
      expect(
        queryClient.getQueryState(queryKeys.superadminList("tenants", { page: 1 }))
          ?.isInvalidated,
      ).toBe(true),
    );
  });
});
