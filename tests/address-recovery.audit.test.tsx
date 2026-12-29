import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestQueryClient } from "./support/test-utils";
import { queryKeys } from "@/lib/query-keys";
import { parseStoredAddress } from "@/lib/provinces";
import { StrictMode } from "react";
import { customerAddressesQueryKey, parseCustomerAddressesResponse } from "@/lib/customer-addresses";
import CheckoutView from "@/features/checkout/CheckoutView";
import AccountAddressPanel from "@/features/storefront/account/AccountAddressPanel";
import LocationsPage from "@/app/(app)/admin/locations/page";
import { AdminAccessProvider } from "@/components/admin/AdminAccessProvider";
import type { TenantCustomer } from "@/components/storefront/CustomerAuthProvider";

const { auth, push, apiMock, customerMock } = vi.hoisted(() => ({
  auth: { account: { id: 1, name: "Test Buyer", email: "buyer@example.test" }, customer: null as TenantCustomer | null },
  push: vi.fn(), apiMock: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
  customerMock: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));
vi.mock("next/navigation", () => ({useRouter: () => ({ push, replace: vi.fn() }), useSearchParams: () => ({ get: () => null })}));
vi.mock("@/lib/api", () => ({ TENANT_ID_KEY: "tenant_id", default: apiMock }));
vi.mock("@/lib/customerApi", () => ({ default: customerMock, getCustomerToken: () => "test-only-token" }));
vi.mock("@/components/storefront/CustomerAuthProvider", () => ({ useCustomerAuth: () => auth }));
vi.mock("@/components/storefront/StoreHeader", () => ({ default: () => null }));
vi.mock("@/lib/provinces", async () => { const actual = await vi.importActual<typeof import("@/lib/provinces")>("@/lib/provinces"); return {...actual,parseStoredAddress:vi.fn(actual.parseStoredAddress)}; });
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() }}));

const provinces = [
  { code: 79, name: "Thành phố Hồ Chí Minh", division_type: "thành phố" },
  { code: 1, name: "Thành phố Hà Nội", division_type: "thành phố" },
];
const hcmWards = [
  { code: 26743, name: "Phường Bến Thành", division_type: "phường", province_code: 79 },
  { code: 26737, name: "Phường Tân Định", division_type: "phường", province_code: 79 },
];
const hnWards = [{ code: 1, name: "Phường Hoàn Kiếm", division_type: "phường", province_code: 1 }];
const rawLegacy = { id: "bad-address", name: "Test Buyer", phone: "0901234567", street: "12 Former street, Unknown province", city: "", ward: "", province_code: null, ward_code: null, is_default: true };
const validAddress = { ...rawLegacy, id: "valid-address", street: "18 Test", city: provinces[0].name, ward: hcmWards[0].name, province_code: 79, ward_code: 26743, is_default: false };
const addrPayload = (addresses: unknown[]) => ({ data: { data: {}, meta: { addresses } } });
const customer = (default_address: unknown = rawLegacy) => ({ id: 9, name: "Test Buyer", phone: "0901234567", default_address } as TenantCustomer);
const quote = {
  token: "fake-quote", status: "ok", currency: "VND", expires_at: null, lines: [],
  subtotal: "100000.00", discount_total: "0.00", shipping_total: "0.00", tax_total: "0.00", grand_total: "100000.00",
  subtotal_dong: 100000, discount_dong: 0, shipping_dong: 0, tax_dong: 0, grand_total_dong: 100000,
  discount: null, shipping_policy: { code: "free", label: "Free", amount_dong: 0 },
  tax_profile: { status: "unconfigured", determined: false },
  seller: { name: "Test Shop", tenant_id: "test", domain: "shop.test" },
  payment_methods: [{ code: "cod", label: "COD", available: true, requires_positive_total: false }],
};
const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const select = (prefix: string, code: number) => fireEvent.change(byId<HTMLSelectElement>(prefix + "-province"), { target: { value: String(code) } });
const selectWard = async (prefix: string, name: string) => {
  await waitFor(() => expect(byId<HTMLInputElement>(prefix+"-ward").disabled).toBe(false));
  fireEvent.focus(byId(prefix+"-ward"));
  fireEvent.click(await screen.findByRole("button", { name }));
};
function makeClient() {
  const c = createTestQueryClient();
  c.setQueryDefaults(customerAddressesQueryKey(9),{staleTime:Infinity});
  c.setQueryDefaults(queryKeys.provinces,{gcTime:86400000});
  // Force all picker lookup data to local fixtures, while parseStoredAddress still uses mocked fetch.
  c.setQueryData(queryKeys.provinces, provinces);
  c.setQueryData(queryKeys.wards(79), hcmWards);
  c.setQueryData(queryKeys.wards(1), hnWards);
  return c;
}
const wrapper = (c: ReturnType<typeof makeClient>, child: React.ReactNode) => <QueryClientProvider client={c}>{child}</QueryClientProvider>;
const accountPanel = (c: ReturnType<typeof makeClient>, testCustomer = customer()) =>
  render(wrapper(c, <AccountAddressPanel active customer={testCustomer} onRefresh={async()=>{}} setMessage={vi.fn()} setError={vi.fn()} />));

let fetchMock: ReturnType<typeof vi.fn>;
const fixtureResponse = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
beforeEach(() => {
  vi.resetAllMocks();
  localStorage.setItem("cart_session_id", "test-session");
  auth.customer = customer();
  apiMock.get.mockImplementation((url: string) => {
    if (url === "/cart") return Promise.resolve({data:{data:{items:[{id:11,quantity:1,variant:{price:"100000.00",product:{name:"Test product"}}}]}}});
    if (url === "/checkout/sepay-bank-hub") return Promise.resolve({data:{data:{available:false}}});
    if (url === "/tenant-info") return Promise.resolve({data:{data:{status:"active",open_for_sales:true}}});
    if (url === "/admin/access-context") return Promise.resolve({data:{data:{tenant:"warehouse-test",role:"owner",permissions:["*"],stores:[{id:"warehouse-test",name:"Warehouse test",domain:null,role:"owner"}]}}});
    return Promise.resolve({data:{data:[]}});
  });
  apiMock.post.mockImplementation((url: string) => Promise.resolve({data:{data:url==="/checkout/quote"?quote:{id:3,code:"WH01",name:"Test warehouse",is_active:true}}}));
  customerMock.get.mockResolvedValue(addrPayload([rawLegacy,validAddress]));
  customerMock.post.mockImplementation((url: string) => Promise.resolve({data:{data:url==="/checkout/quote"?quote:{order_number:"TEST-ORDER"}}}));
  customerMock.put.mockResolvedValue({data:{data:{}}});
  fetchMock = vi.fn(async (url: string) => {
    if (String(url).includes("/?depth=1")) return fixtureResponse(provinces);
    if (String(url).includes("/p/79?depth=2")) return fixtureResponse({wards:hcmWards});
    if (String(url).includes("/p/1?depth=2")) return fixtureResponse({wards:hnWards});
    throw Error("Unexpected fetch blocked: "+String(url));
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); localStorage.clear(); });

describe("real address picker integration (no live requests)", () => {
  it("checkout: malformed saved address object can be replaced and survives rerender/refetch through submit", async () => {
    const c = makeClient();
    const view = render(wrapper(c, <CheckoutView/>));
    await waitFor(()=>expect(byId<HTMLInputElement>("address-street")?.value).toBe(rawLegacy.street));
    await waitFor(()=>expect(customerMock.post.mock.calls.some(([url])=>url==="/checkout/quote")).toBe(true));
    fireEvent.change(byId("address-street"),{target:{value:"22 New test street"}});
    select("address",79);
    await selectWard("address",hcmWards[1].name);
    auth.customer = customer({...rawLegacy}); // new customer object / auth rerender
    view.rerender(wrapper(c,<CheckoutView/>));
    await act(async()=>{await c.invalidateQueries({queryKey:customerAddressesQueryKey(9)});});
    expect(byId<HTMLInputElement>("address-street").value).toBe("22 New test street");
    expect(byId<HTMLSelectElement>("address-province").value).toBe("79");
    expect(byId<HTMLInputElement>("address-ward").value).toBe(hcmWards[1].name);
    expect(vi.mocked(parseStoredAddress)).not.toHaveBeenCalled();
    await waitFor(()=>expect((screen.getByRole("button",{name:/Hoàn tất đặt hàng/}) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button",{name:/Hoàn tất đặt hàng/}));
    await waitFor(()=>expect(customerMock.post).toHaveBeenCalledWith("/checkout",expect.objectContaining({shipping_address:{address:"22 New test street",city:provinces[0].name,ward:hcmWards[1].name,province_code:79,ward_code:26737}}),expect.anything()));
  });
  it("checkout: literal malformed legacy string is discarded by parser, but manual address still survives rerender", async () => {
    auth.customer = customer("unparsed old address");
    customerMock.get.mockResolvedValue({data:{data:"unparsed old address"}});
    const c=makeClient(); const v=render(wrapper(c,<CheckoutView/>));
    await waitFor(()=>expect(byId<HTMLInputElement>("address-street")).toBeTruthy());
    expect(byId<HTMLInputElement>("address-street").value).toBe("");
    fireEvent.change(byId("address-street"),{target:{value:"New street"}});
    select("address",1); await selectWard("address",hnWards[0].name);
    v.rerender(wrapper(c,<CheckoutView/>));
    expect(byId<HTMLInputElement>("address-street").value).toBe("New street");
    expect(byId<HTMLSelectElement>("address-province").value).toBe("1");
    expect(byId<HTMLInputElement>("address-ward").value).toBe(hnWards[0].name);
  });
  it("checkout: obsolete numeric codes can be changed, and choosing a different saved address still works", async()=>{
    customerMock.get.mockResolvedValue(addrPayload([{...rawLegacy,province_code:9999,ward_code:99999,city:"Old province",ward:"Old ward"},validAddress]));
    const c=makeClient(); c.setQueryData(queryKeys.wards(9999),[]); render(wrapper(c,<CheckoutView/>));
    await waitFor(()=>expect(byId<HTMLInputElement>("address-street")?.value).toBe(rawLegacy.street));
    select("address",1); await selectWard("address",hnWards[0].name);
    expect(byId<HTMLSelectElement>("address-province").value).toBe("1");
    fireEvent.change(byId("checkout-saved-address"),{target:{value:"valid-address"}});
    expect(byId<HTMLSelectElement>("address-province").value).toBe("79");
    expect(byId<HTMLInputElement>("address-ward").value).toBe(hcmWards[0].name);
  });
  it("account edit: failed legacy parse runs once; user can choose province then ward without being reset", async () => {
    const c = makeClient(); c.setQueryData(customerAddressesQueryKey(9), parseCustomerAddressesResponse(addrPayload([rawLegacy]).data));
    accountPanel(c);
    fireEvent.click((await screen.findAllByRole("button",{name:"Sửa"}))[0]);
    await waitFor(()=>expect(vi.mocked(parseStoredAddress)).toHaveBeenCalledTimes(1));
    await waitFor(()=>expect(byId<HTMLSelectElement>("account-address-province").options.length).toBeGreaterThan(1));
    await act(async()=>{await Promise.resolve();});
    select("account-address",79);
    await act(async()=>{await Promise.resolve();});
    expect(byId<HTMLSelectElement>("account-address-province").value).toBe("79");
    await selectWard("account-address",hcmWards[0].name);
    expect(vi.mocked(parseStoredAddress)).toHaveBeenCalledTimes(1);
    expect(byId<HTMLInputElement>("account-address-ward").value).toBe(hcmWards[0].name);
  });
  it("account edit: delayed failed legacy parse must not overwrite manually typed street", async () => {
    const deferred=Promise.withResolvers<Awaited<ReturnType<typeof parseStoredAddress>>>(); vi.mocked(parseStoredAddress).mockReturnValueOnce(deferred.promise);
    const c=makeClient(); c.setQueryData(customerAddressesQueryKey(9),parseCustomerAddressesResponse(addrPayload([rawLegacy]).data));accountPanel(c);
    fireEvent.click((await screen.findAllByRole("button",{name:"Sửa"}))[0]);
    await waitFor(()=>expect(vi.mocked(parseStoredAddress)).toHaveBeenCalledTimes(1));
    fireEvent.change(byId("account-address-street"),{target:{value:"22 Corrected street"}});
    await act(async()=>{deferred.resolve({street:rawLegacy.street,provinceCode:null,provinceName:"",wardCode:null,wardName:""});await deferred.promise;});
    expect(byId<HTMLInputElement>("account-address-street").value).toBe("22 Corrected street");
  });
  it("account: identical persisted text is parsed once under StrictMode and refetch; only changed text causes a new parse", async () => {
    const c=makeClient();
    const original={...rawLegacy,street:"12 St, "+hcmWards[0].name+", "+provinces[0].name};
    c.setQueryData(customerAddressesQueryKey(9),parseCustomerAddressesResponse(addrPayload([original]).data));
    render(wrapper(c,<StrictMode><AccountAddressPanel active customer={customer()} onRefresh={async()=>{}} setMessage={vi.fn()} setError={vi.fn()}/></StrictMode>));
    fireEvent.click(await screen.findByRole("button",{name:"Sửa"}));
    await waitFor(()=>expect(byId<HTMLSelectElement>("account-address-province").value).toBe("79"));
    expect(vi.mocked(parseStoredAddress)).toHaveBeenCalledTimes(1);
    await act(async()=>{c.setQueryData(customerAddressesQueryKey(9),parseCustomerAddressesResponse(addrPayload([{...original,name:"New recipient"}]).data));});
    expect(vi.mocked(parseStoredAddress)).toHaveBeenCalledTimes(1);
    const changed={...original,street:"99 St, "+hnWards[0].name+", "+provinces[1].name};
    await act(async()=>{c.setQueryData(customerAddressesQueryKey(9),parseCustomerAddressesResponse(addrPayload([changed]).data));});
    await waitFor(()=>expect(byId<HTMLSelectElement>("account-address-province").value).toBe("1"));
    expect(byId<HTMLInputElement>("account-address-ward").value).toBe(hnWards[0].name);
    expect(byId<HTMLInputElement>("account-address-street").value).toBe("99 St");
    expect(vi.mocked(parseStoredAddress)).toHaveBeenCalledTimes(2);
  });
  it("account: same persisted text on another address reuses the parsed result; pending old result cannot overwrite a newly opened address", async () => {
    const c=makeClient();
    const second={...rawLegacy,id:"same-text",name:"Second"};
    const different={...validAddress,id:"different",street:"Different",name:"Other"};
    c.setQueryData(customerAddressesQueryKey(9),parseCustomerAddressesResponse(addrPayload([rawLegacy,second,different]).data));
    const pending=Promise.withResolvers<Awaited<ReturnType<typeof parseStoredAddress>>>();
    vi.mocked(parseStoredAddress).mockReturnValueOnce(pending.promise);
    accountPanel(c);
    fireEvent.click((await screen.findAllByRole("button",{name:"Sửa"}))[0]);
    await waitFor(()=>expect(vi.mocked(parseStoredAddress)).toHaveBeenCalledTimes(1));
    fireEvent.click((await screen.findAllByRole("button",{name:"Sửa"}))[1]);
    expect(vi.mocked(parseStoredAddress)).toHaveBeenCalledTimes(1);
    fireEvent.click((await screen.findAllByRole("button",{name:"Sửa"}))[2]);
    await act(async()=>{pending.resolve({street:"Obsolete",provinceCode:1,provinceName:provinces[1].name,wardCode:1,wardName:hnWards[0].name});await pending.promise;});
    expect(byId<HTMLInputElement>("account-address-street").value).toBe("Different");
    expect(byId<HTMLSelectElement>("account-address-province").value).toBe("79");
    expect(byId<HTMLInputElement>("account-address-ward").value).toBe(hcmWards[0].name);
    expect(vi.mocked(parseStoredAddress)).toHaveBeenCalledTimes(1);
  });
  it("account: a successful parse resolving late cannot undo a user-selected partial address or clear",async()=>{
    const c=makeClient();
    c.setQueryData(customerAddressesQueryKey(9),parseCustomerAddressesResponse(addrPayload([rawLegacy]).data));
    const pending=Promise.withResolvers<Awaited<ReturnType<typeof parseStoredAddress>>>();
    vi.mocked(parseStoredAddress).mockReturnValueOnce(pending.promise);
    accountPanel(c);
    fireEvent.click(await screen.findByRole("button",{name:"Sửa"}));
    await waitFor(()=>expect(vi.mocked(parseStoredAddress)).toHaveBeenCalledTimes(1));
    await waitFor(()=>expect(byId<HTMLSelectElement>("account-address-province").options.length).toBeGreaterThan(1));
    select("account-address",79);
    await act(async()=>{pending.resolve({street:"Old resolved",provinceCode:1,provinceName:provinces[1].name,wardCode:1,wardName:hnWards[0].name});await pending.promise;});
    expect(byId<HTMLSelectElement>("account-address-province").value).toBe("79");
    expect(byId<HTMLInputElement>("account-address-ward").value).toBe("");
    await selectWard("account-address",hcmWards[1].name);
    fireEvent.change(byId("account-address-province"),{target:{value:""}});
    expect(byId<HTMLSelectElement>("account-address-province").value).toBe("");
    expect(vi.mocked(parseStoredAddress)).toHaveBeenCalledTimes(1);
  });


  it("account add: manual province/ward and street persist, sends expected address data", async()=>{
    const c=makeClient(); accountPanel(c);
    fireEvent.click(await screen.findByRole("button",{name:/Thêm địa chỉ/}));
    fireEvent.change(byId("account-address-street"),{target:{value:"88 Test street"}});
    await waitFor(()=>expect(byId<HTMLSelectElement>("account-address-province").options.length).toBeGreaterThan(1)); select("account-address",1); await selectWard("account-address",hnWards[0].name);
    fireEvent.click(screen.getByRole("button",{name:"Lưu địa chỉ"}));
    await waitFor(()=>expect(customerMock.put).toHaveBeenCalledWith("/customer/addresses",expect.objectContaining({addresses:expect.arrayContaining([expect.objectContaining({street:"88 Test street",province_code:1,ward_code:1})])})));
  });
  it("warehouse create: after 422 address rejection, can change province/ward and retry with corrected composed address",async()=>{
    const c=makeClient(); apiMock.post.mockRejectedValueOnce({response:{status:422,data:{errors:{province_id:["Test invalid province"]}}}});
    render(wrapper(c,<AdminAccessProvider><LocationsPage/></AdminAccessProvider>));
    fireEvent.click(await screen.findByRole("button",{name:"Thêm kho"}));
    fireEvent.change(byId("location-code"),{target:{value:"WH01"}});
    fireEvent.change(byId("location-name"),{target:{value:"Test warehouse"}});
    fireEvent.change(byId("location-address-street"),{target:{value:"12 Old"}});
    select("location-address",79);await selectWard("location-address",hcmWards[1].name);
    fireEvent.click(screen.getByRole("button",{name:"Lưu kho"}));
    await screen.findByText("Test invalid province");
    expect(byId<HTMLSelectElement>("location-address-province").value).toBe("79");
    fireEvent.change(byId("location-address-street"),{target:{value:"22 New"}});
    select("location-address",1); await selectWard("location-address",hnWards[0].name);
    fireEvent.click(screen.getByRole("button",{name:"Lưu kho"}));
    await waitFor(()=>expect(apiMock.post).toHaveBeenLastCalledWith("/admin/locations",expect.objectContaining({province_id:1,address:"22 New, "+hnWards[0].name+", "+provinces[1].name})));
  });
});
