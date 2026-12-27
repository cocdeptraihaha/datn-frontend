import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import StoreHeader from "@/components/storefront/StoreHeader";
import StorefrontFooter from "@/components/storefront/StorefrontFooter";

const data = vi.hoisted(() => ({ name: "Tên mới", logo_url: "/logo.png" as string | null }));
vi.mock("next/navigation", () => ({ useParams: () => ({ store: "slug" }), useRouter: () => ({}) }));
vi.mock("@/features/catalog/queries", () => ({useTenantInfoQuery: () => ({ data: { data } })}));
vi.mock("@/components/storefront/CustomerAuthProvider", () => ({useCustomerAuth: () => ({account:null})}));
vi.mock("@/components/storefront/CustomerLoginProvider", () => ({useCustomerLogin: () => ({})}));
vi.mock("@/components/storefront/HeaderSearch", () => ({default: () => null}));
vi.mock("@/components/storefront/StorefrontBanners", () => ({default: () => null}));
vi.mock("@/components/storefront/StorefrontSuspensionBanner", () => ({default: () => null}));
vi.mock("@/components/storefront/StorefrontThemeProvider", () => ({useStorefrontTheme: () => ({banners:[]})}));
afterEach(() => { cleanup(); data.logo_url = "/logo.png"; });
it("shows the canonical name and logo on the storefront header and footer", () => {
  render(<><StoreHeader tenantName="slug"/><StorefrontFooter storeName={data.name} logoUrl={data.logo_url}/></>);
  const headerLink = screen.getByRole("link",{name:"Tên mới"});
  expect(headerLink.getAttribute("href")).toBe("/");
  expect(headerLink.querySelector("img")?.getAttribute("src")).toBe("/logo.png");
  expect(screen.getByRole("contentinfo").querySelector("img")?.getAttribute("src")).toBe("/logo.png");
});
it("keeps a default store icon and name when no logo is configured", () => {
  data.logo_url = null; render(<StoreHeader />);
  const link = screen.getByRole("link",{name:"Tên mới"});
  expect(link.querySelector("img")).toBeNull(); expect(link.querySelector("svg")).not.toBeNull();
});
