import { describe, expect, it } from "vitest";
import { quotaGate, featureGate, parseMerchantEntitlements, quotaDisplay, storageUploadReason, subscriptionStatusLabel } from "@/features/admin/subscription/merchant-entitlements";
import { aiSettingAllowedByPlan, DEFAULT_AI_SETTINGS, parseAiSettings } from "@/lib/aiAssistant";
import { entitlementFixture } from "../../../support/merchant-entitlements-fixture";

const read = (data = entitlementFixture()) => ({ data, isPending: false, isError: false });
describe("merchant entitlement gates", () => {
  it("distinguishes exactly at limit, above, zero and unlimited", () => {
    const base = entitlementFixture();
    expect(quotaGate(read(), "products").state).toBe("allowed");
    expect(quotaGate(read({...base, usage: {...base.usage, products: 10}, remaining:{...base.remaining, products:0}}), "products").state).toBe("at_limit");
    expect(quotaGate(read({...base, usage: {...base.usage, products: 11}}), "products").state).toBe("over_limit");
    expect(quotaGate(read({...base, usage: {...base.usage, products: 0}, limits:{...base.limits, products:0}, remaining:{...base.remaining, products:0}}), "products").state).toBe("at_limit");
    expect(quotaGate(read({...base, limits:{...base.limits, products:null}}), "products").state).toBe("unlimited");
  });
  it("does not grant quotas to expired plans or forbidden roles", () => {
    expect(quotaGate(read(), "staff", false).state).toBe("permission");
    expect(quotaGate(read(), "staff", true, false).state).toBe("inactive");
    expect(quotaGate(read(entitlementFixture("tenant-1",{active:false})), "products").state).toBe("inactive");
    expect(quotaGate({isPending:true,isError:false},"products").state).toBe("checking");
    expect(quotaGate({isPending:false,isError:true},"products").state).toBe("unknown");
  });
  it("fails closed for finite quota with unknown usage", () => {
    const base = entitlementFixture();
    expect(quotaGate(read({...base, usage:{...base.usage,staff:null}}), "staff").state).toBe("unknown");
    expect(quotaGate(read({...base, limits:{...base.limits,staff:null}, usage:{...base.usage,staff:null}}), "staff").state).toBe("unknown");
    expect(quotaGate(read({...base, limits:{...base.limits,storage_mb:null},storage_limit_bytes:null,storage_remaining_bytes:null,storage_bytes:null}),"storage_mb").state).toBe("unknown");
    expect(subscriptionStatusLabel("not_started")).toBe("Chưa đến ngày hiệu lực");
    expect(subscriptionStatusLabel("unrecognized")).toBe("Chưa xác định");
    expect(quotaGate(read({...base, storage_limit_bytes:null}), "storage_mb").state).toBe("unknown");
    expect(() => parseMerchantEntitlements({data:{active:true}})).toThrow();
    expect(() => parseMerchantEntitlements({data:{...base, limits:{products:5}}})).toThrow();
    expect(parseMerchantEntitlements({data:base})).toEqual(base);
  });
  it("uses storage bytes rather than rounded MB, including one byte remaining", () => {
    const base = entitlementFixture();
    const nearlyFull = {...base, storage_bytes:104857599, storage_remaining_bytes:1};
    expect(quotaGate(read(nearlyFull),"storage_mb").state).toBe("allowed");
    expect(storageUploadReason(read(nearlyFull),1)).toBeNull();
    expect(storageUploadReason(read(nearlyFull),2)).not.toBeNull();
    expect(quotaDisplay(nearlyFull,"storage_mb").full).toBe(false);
  });
  it("keeps AI plan grants and staff permission independent", () => {
    const base = entitlementFixture();
    const puckOnly = read({...base, features:{ai_admin:false,ai_puck:true,ai_storefront:false}});
    expect(featureGate(puckOnly,"ai_admin").state).toBe("feature");
    expect(featureGate(puckOnly,"ai_puck").state).toBe("allowed");
    expect(featureGate(puckOnly,"ai_puck",false).state).toBe("permission");
    expect(featureGate(read({...base,active:false}),"ai_puck").state).toBe("inactive");
  });
});

describe("AI subscription plan switches", () => {
  it("keeps shared master and independent Puck rights, retains stored settings", () => {
    const plan = {ai_admin:false,ai_puck:true,ai_storefront:false};
    expect(aiSettingAllowedByPlan(plan,"merchant")).toBe(true);
    expect(aiSettingAllowedByPlan(plan,"orders")).toBe(false);
    expect(aiSettingAllowedByPlan(plan,"descriptions")).toBe(false);
    expect(aiSettingAllowedByPlan(plan,"layout_create")).toBe(true);
    expect(aiSettingAllowedByPlan(plan,"storefront")).toBe(false);
    const config = {...DEFAULT_AI_SETTINGS,merchant:true,orders:true,layout_create:true};
    const parsed = parseAiSettings({data:{owner:true,configured:true,settings:config,capabilities:[],plan_features:plan}});
    expect(parsed?.settings.orders).toBe(true);
    expect(parsed?.plan_features).toEqual(plan);
    expect(parseAiSettings({data:{owner:true,configured:true,settings:config,capabilities:[],plan_features:{ai_admin:true}}})).toBeNull();
  });
});
