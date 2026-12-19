import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import type { Mock } from "vitest";
import { QueryClientProvider } from "@tanstack/react-query";
import { fetchProvinces, fetchWards } from "@/lib/provinces";
import { queryKeys } from "@/lib/query-keys";
import { createTestQueryClient } from "../../support/test-utils";
import { useProvincesQuery, useWardsQuery } from "@/features/address/queries";

vi.mock("@/lib/provinces", () => ({
  fetchProvinces: vi.fn(),
  fetchWards: vi.fn(),
}));

const fetchProvincesMock = fetchProvinces as unknown as Mock;
const fetchWardsMock = fetchWards as unknown as Mock;

const makeWrapper = () => {
  const queryClient = createTestQueryClient();
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, Wrapper };
};

describe("address queries", () => {
  beforeEach(() => {
    fetchProvincesMock.mockReset();
    fetchWardsMock.mockReset();
  });

  it("loads provinces under the stable key", async () => {
    const provinces = [{ code: 79, name: "Thành phố Hồ Chí Minh" }];
    fetchProvincesMock.mockResolvedValue(provinces);
    const { queryClient, Wrapper } = makeWrapper();

    const { result } = renderHook(() => useProvincesQuery(), { wrapper: Wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(queryClient.getQueryData(queryKeys.provinces)).toEqual(provinces);
  });

  it("only loads wards when a province is selected", async () => {
    const wards = [{ code: 26743, name: "Phường Bến Thành", province_code: 79 }];
    fetchWardsMock.mockResolvedValue(wards);
    const { Wrapper } = makeWrapper();

    const initialProps: { provinceCode: number | null } = { provinceCode: null };
    const { result, rerender } = renderHook(
      ({ provinceCode }: { provinceCode: number | null }) => useWardsQuery(provinceCode),
      { wrapper: Wrapper, initialProps },
    );

    expect(result.current.fetchStatus).toBe("idle");
    expect(fetchWardsMock).not.toHaveBeenCalled();

    rerender({ provinceCode: 79 });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchWardsMock).toHaveBeenCalledWith(79);
    expect(result.current.data).toEqual(wards);
  });
});
