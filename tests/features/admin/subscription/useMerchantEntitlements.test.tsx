import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useMerchantEntitlements } from "@/features/admin/subscription/useMerchantEntitlements";
import api from "@/lib/api";
import { entitlementResponse } from "../../../support/merchant-entitlements-fixture";
import { QueryWrapper } from "../../../support/test-utils";

const state = vi.hoisted(() => ({tenantId: "tenant-1", role:"staff", canWrite:true, loading:false, switchingStoreId: null as string | null, can:(permission:string) => permission === "products.create"}));
vi.mock("@/components/admin/AdminAccessProvider", () => ({useAdminAccess: () => state}));
vi.mock("@/lib/api", () => ({default:{get:vi.fn()}}));
afterEach(() => {cleanup();vi.resetAllMocks();state.tenantId="tenant-1";state.switchingStoreId=null;});
describe("merchant entitlements tenant and role boundary", () => {
  it("never renders prior shop caps on store switch even while new response is delayed", async () => {
    vi.mocked(api.get).mockResolvedValueOnce(entitlementResponse());
    const {result, rerender} = renderHook(() => useMerchantEntitlements(),{wrapper:QueryWrapper});
    await waitFor(() => expect(result.current.data?.tenant_id).toBe("tenant-1"));
    expect(result.current.gate("products","products.create").blocked).toBe(false);
    expect(result.current.gate("staff","staff.invite").state).toBe("permission");
    state.switchingStoreId="tenant-2";
    rerender();
    expect(result.current.data).toBeUndefined();
    expect(result.current.gate("products","products.create").state).toBe("checking");
    const second = Promise.withResolvers<ReturnType<typeof entitlementResponse>>();
    vi.mocked(api.get).mockReturnValueOnce(second.promise);
    state.tenantId="tenant-2";state.switchingStoreId=null;
    rerender();
    expect(result.current.data).toBeUndefined();
    second.resolve(entitlementResponse("tenant-2",{active:false}));
    await waitFor(() => expect(result.current.data?.tenant_id).toBe("tenant-2"));
    expect(result.current.gate("products","products.create").state).toBe("inactive");
  });
  it("rejects a mismatched response even if backend claims unlimited", async () => {
    vi.mocked(api.get).mockResolvedValueOnce(entitlementResponse("tenant-2"));
    const {result} = renderHook(() => useMerchantEntitlements(),{wrapper:QueryWrapper});
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.gate("products","products.create").state).toBe("unknown");
  });
});
