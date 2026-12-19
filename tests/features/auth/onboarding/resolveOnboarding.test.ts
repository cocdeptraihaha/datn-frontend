import { describe, expect, it } from "vitest";
import { resolveOnboarding } from "@/features/auth/onboarding/resolveOnboarding";

describe("resolveOnboarding", () => {
  it("keeps checking while the query is pending or non-success without error", () => {
    expect(
      resolveOnboarding({ envelope: undefined, isError: false, status: "pending" }),
    ).toEqual({ view: "checking", redirectTarget: null });
    expect(
      resolveOnboarding({ envelope: undefined, isError: false, status: "error" }),
    ).toEqual({ view: "checking", redirectTarget: null });
  });

  it("fails closed without redirect when the payload is malformed", () => {
    for (const envelope of [undefined, { data: null }, { data: "invalid" }, { data: [] }]) {
      expect(resolveOnboarding({ envelope, isError: false, status: "success" })).toEqual({
        view: "unverifiable",
        redirectTarget: null,
      });
    }

    expect(
      resolveOnboarding({
        envelope: { data: { is_super_admin: false, tenants: [] } },
        isError: true,
        status: "success",
      }),
    ).toEqual({ view: "unverifiable", redirectTarget: null });
  });

  it("fails closed when merchant tenants are missing or not an array", () => {
    for (const tenants of [undefined, null, "bad", 1, {}]) {
      expect(
        resolveOnboarding({
          envelope: { data: { is_super_admin: false, tenants } },
          isError: false,
          status: "success",
        }),
      ).toEqual({ view: "unverifiable", redirectTarget: null });
    }
  });

  it("redirects platform accounts to login regardless of tenant data", () => {
    expect(
      resolveOnboarding({
        envelope: { data: { is_super_admin: true } },
        isError: false,
        status: "success",
      }),
    ).toEqual({ view: "redirecting", redirectTarget: "/auth/login" });

    expect(
      resolveOnboarding({
        envelope: { data: { is_super_admin: true, tenants: [{ id: "a" }, { id: "b" }] } },
        isError: false,
        status: "success",
      }),
    ).toEqual({ view: "redirecting", redirectTarget: "/auth/login" });
  });

  it("routes zero, one and multiple stores without merging login policy", () => {
    expect(
      resolveOnboarding({
        envelope: { data: { is_super_admin: false, tenants: [] } },
        isError: false,
        status: "success",
      }),
    ).toEqual({ view: "welcome", redirectTarget: null });

    expect(
      resolveOnboarding({
        envelope: { data: { tenants: [{ id: "a" }] } },
        isError: false,
        status: "success",
      }),
    ).toEqual({ view: "redirecting", redirectTarget: "/admin" });

    expect(
      resolveOnboarding({
        envelope: { data: { tenants: [{ id: "a" }, { id: "b" }] } },
        isError: false,
        status: "success",
      }),
    ).toEqual({ view: "redirecting", redirectTarget: "/admin/select-store" });
  });
});
