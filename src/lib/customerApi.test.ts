import { afterEach, describe, expect, it } from "vitest";
import {
  clearCustomerToken,
  getCustomerToken,
  setCustomerToken,
} from "./customerApi";

describe("customer token storage", () => {
  afterEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it("stores the token per storefront host in sessionStorage", () => {
    setCustomerToken("customer-token-1");

    expect(
      sessionStorage.getItem(`customer_token:${window.location.hostname}`),
    ).toBe("customer-token-1");
    expect(getCustomerToken()).toBe("customer-token-1");
  });

  it("clears the token without touching localStorage", () => {
    setCustomerToken("customer-token-2");
    clearCustomerToken();

    expect(getCustomerToken()).toBeNull();
    expect(
      localStorage.getItem(`customer_token:${window.location.hostname}`),
    ).toBeNull();
  });
});
