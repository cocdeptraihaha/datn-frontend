import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Mock } from "vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import { getThemeKit } from "@/page-builder/theme-kits";
import {
  fetchSitePage,
  publishSitePage,
  saveSitePageDraft,
} from "@/page-builder/services/site-pages";
import CreateStorePage from "@/app/(app)/auth/create-store/page";

const { push, replace, getRootDomainMock, tokenState } = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  getRootDomainMock: vi.fn(() => "localhost"),
  tokenState: { current: "token-123" as string | null },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
}));
vi.mock("next/link", () => ({
  default: ({
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a {...props}>{children}</a>,
}));
vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn() },
  getRootDomain: getRootDomainMock,
  TENANT_ID_KEY: "tenant_id",
  isTenantHost: () => false,
  isPlatformHost: () => false,
  getPlatformHost: () => "platform.localhost",
}));
vi.mock("@/lib/useAccessToken", () => ({
  useAccessToken: () => tokenState.current,
}));
vi.mock("@/lib/useStoreStatus", () => ({
  writeRememberedTenant: (tenantId: string | null) => {
    if (tenantId) localStorage.setItem("tenant_id", tenantId);
    else localStorage.removeItem("tenant_id");
  },
}));
vi.mock("@/lib/query-keys", () => ({
  queryKeys: { subscriptionState: ["subscription", "state"], authMe: ["auth", "me"] }
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));
vi.mock("@/page-builder/services/site-pages", () => ({
  fetchSitePage: vi.fn(),
  saveSitePageDraft: vi.fn(),
  publishSitePage: vi.fn(),
}));
vi.mock("@/features/auth/create-store/StorePlanStep", () => ({
  default: ({
    tenantId,
    storeName,
    onFinish,
  }: {
    tenantId: string;
    storeName?: string;
    onFinish: () => void;
  }) => (
    <div>
      <h2>Chọn gói cước</h2>
      <p data-testid="plan-tenant">{tenantId}</p>
      <p data-testid="plan-store">{storeName}</p>
      <button type="button" onClick={onFinish}>
        Hoàn tất chọn gói
      </button>
    </div>
  ),
}));

const get = api.get as unknown as Mock;
const post = api.post as unknown as Mock;
const getRootDomain = getRootDomainMock as unknown as Mock;
const fetchPage = fetchSitePage as unknown as Mock;
const saveDraft = saveSitePageDraft as unknown as Mock;
const publishPage = publishSitePage as unknown as Mock;

const seededHomePage = {
  slug: "home",
  title: "Trang chủ",
  page_type: "home",
  draft_data: {
    content: [
      {
        type: "RichTextSection",
        props: { id: "seed-home", title: "Nội dung cũ", content: "Trang chủ cũ" },
      },
    ],
    root: { props: { title: "Trang chủ" } },
  },
  draft_version: 1,
  published_version: 1,
  published_at: null,
  updated_at: null,
  has_unpublished_changes: false,
  unpublished_changes: [],
};

const renderPage = () =>
  render(
    <QueryWrapper>
      <CreateStorePage />
    </QueryWrapper>,
  );

const advanceToReview = async (storeName = "My Shop", slug = "my-shop") => {
  await screen.findByLabelText("Tên cửa hàng");
  fireEvent.change(screen.getByLabelText("Tên cửa hàng"), {
    target: { value: storeName },
  });
  await waitFor(() =>
    expect(
      (screen.getByLabelText(/Tên miền phụ|Địa chỉ trang web/) as HTMLInputElement).value,
    ).toBe(slug),
  );
  fireEvent.click(screen.getByRole("button", { name: /Tiếp tục: Chọn giao diện/ }));
  await screen.findByRole("radio", { name: /Tối giản/ });
  fireEvent.click(screen.getByRole("button", { name: /Tiếp tục: Xem lại/ }));
  await screen.findByRole("button", { name: /Tạo cửa hàng ngay/ });
};

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("create-store page", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    window.history.replaceState(null, "", "/");
    tokenState.current = "token-123";
    getRootDomain.mockReturnValue("localhost");
    get.mockResolvedValue({ data: { data: { can_create_store: true } } });
    fetchPage.mockResolvedValue(seededHomePage);
    saveDraft.mockImplementation(
      (_slug: string, data: unknown, expectedVersion: number) =>
        Promise.resolve({
          ...seededHomePage,
          draft_data: data,
          draft_version: expectedVersion + 1,
          has_unpublished_changes: true,
        }),
    );
    publishPage.mockResolvedValue({
      ...seededHomePage,
      published_version: 2,
      has_unpublished_changes: false,
    });
  });

  const cachedMerchant = () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60000 } } });
    client.setQueryData(["auth", "me"], { data: { tenants: [{ id: "old-shop" }] } });
    client.setQueryData(["admin", "access-context"], { data: { tenant: "old-shop" } });
    client.setQueryData(["admin", "dashboard"], { tenant: "old-shop" });
    client.setQueryData(["customer", "orders"], ["unrelated"]);
    return client;
  };

  it.each([false, true])("clears merchant context after successful creation (additional shop: %s)", async (additional) => {
    get.mockResolvedValue({ data: { data: {
      can_create_store: true, can_provision_new_store: !additional,
      can_create_unpaid_store: additional, trial_available: false,
    } } });
    post.mockResolvedValue({ data: { data: { id: "new-shop" } } });
    const client = cachedMerchant();
    localStorage.setItem("access_token", "token-123");
    localStorage.setItem("tenant_id", "old-shop");
    fetchPage.mockImplementation(async () => {
      expect(client.getQueryData(["auth", "me"])).toBeUndefined();
      expect(client.getQueryData(["admin", "access-context"])).toBeUndefined();
      expect(client.getQueryData(["admin", "dashboard"])).toBeUndefined();
      expect(client.getQueryData(["customer", "orders"])).toEqual(["unrelated"]);
      expect(localStorage.getItem("access_token")).toBe("token-123");
      expect(localStorage.getItem("tenant_id")).toBe("new-shop");
      return seededHomePage;
    });
    render(<QueryClientProvider client={client}><CreateStorePage /></QueryClientProvider>);
    await advanceToReview("New Shop", "new-shop");
    fireEvent.click(screen.getByRole("button", { name: /Tạo cửa hàng ngay/ }));
    expect((await screen.findByTestId("plan-tenant")).textContent).toBe("new-shop");
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it("keeps existing shop and cached context if creation fails", async () => {
    post.mockRejectedValue({ response: { status: 422, data: { message: "Invalid domain", errors: { domain: ["Domain already exists"] } } } });
    const client = cachedMerchant();
    localStorage.setItem("tenant_id", "old-shop");
    render(<QueryClientProvider client={client}><CreateStorePage /></QueryClientProvider>);
    await advanceToReview();
    fireEvent.click(screen.getByRole("button", { name: /Tạo cửa hàng ngay/ }));
    await screen.findByLabelText("Tên cửa hàng");
    expect(client.getQueryData(["auth", "me"])).toBeDefined();
    expect(client.getQueryData(["admin", "access-context"])).toEqual({ data: { tenant: "old-shop" } });
    expect(localStorage.getItem("tenant_id")).toBe("old-shop");
    expect(fetchPage).not.toHaveBeenCalled();
  });

  it("creates an additional shop using paid setup intent, never starts another trial", async () => {
    get.mockResolvedValue({ data: { data: {
      can_create_store: true, can_provision_new_store: false, can_create_unpaid_store: true,
      trial_available: false, pending_store: null,
    } } });
    post.mockResolvedValue({ data: { data: { id: "shop-second" }, meta: { requires_payment: true } } });
    renderPage();
    await advanceToReview("Second Shop", "second-shop");
    fireEvent.click(screen.getByRole("button", { name: /Tạo cửa hàng ngay/ }));
    expect((await screen.findByTestId("plan-tenant")).textContent).toBe("shop-second");
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith("/auth/stores", expect.objectContaining({
      store_id: "second-shop", purchase_after_creation: true,
    }));
    expect(replace).not.toHaveBeenCalled();
  });

  it("resumes an owned shop awaiting its first payment without creating another shop", async () => {
    get.mockResolvedValue({ data: { data: {
      can_create_store: true, can_provision_new_store: false, can_create_unpaid_store: false,
      trial_available: false, pending_store: { id: "shop-second", name: "Second Shop", url: "http://second.localhost:3000" },
    } } });
    renderPage();
    expect((await screen.findByTestId("plan-tenant")).textContent).toBe("shop-second");
    expect(screen.getByTestId("plan-store").textContent).toBe("Second Shop");
    expect(post).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("redirects to /subscription when the account cannot create a store", async () => {
    get.mockResolvedValue({ data: { data: { can_create_store: false } } });

    renderPage();

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/subscription"));
  });

  it("redirects to login without a session, but not when a stored token exists on hard reload", async () => {
    tokenState.current = null;
    renderPage();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/auth/login"));

    cleanup();
    vi.resetAllMocks();
    tokenState.current = null;
    getRootDomain.mockReturnValue("localhost");
    localStorage.setItem("access_token", "stored-token");
    replace.mockClear();

    renderPage();
    expect(await screen.findByText(/Đang kiểm tra gói cước của bạn/)).toBeTruthy();
    expect(replace).not.toHaveBeenCalledWith("/auth/login");
  });

  it("auto-generates a sanitized subdomain and previews the configured root domain", async () => {
    renderPage();
    await screen.findByLabelText("Tên cửa hàng");

    fireEvent.change(screen.getByLabelText("Tên cửa hàng"), {
      target: { value: "Giày Nam Cao Cấp!" },
    });

    const domain = screen.getByLabelText(/Tên miền phụ|Địa chỉ trang web/) as HTMLInputElement;
    await waitFor(() => expect(domain.value).toBe("giay-nam-cao-cap"));
    expect(await screen.findByText("http://giay-nam-cao-cap.localhost:3000")).toBeTruthy();
    expect(screen.getByText(".localhost")).toBeTruthy();
  });

  it("uses HTTPS without a port for VPS root domains and never hardcodes .localhost", async () => {
    getRootDomain.mockReturnValue("tenantify.id.vn");

    renderPage();
    await screen.findByLabelText("Tên cửa hàng");
    fireEvent.change(screen.getByLabelText("Tên cửa hàng"), {
      target: { value: "My Shop" },
    });

    expect(await screen.findByText("https://my-shop.tenantify.id.vn")).toBeTruthy();
    expect(screen.getByText(".tenantify.id.vn")).toBeTruthy();
    expect(screen.queryByText(".localhost")).toBeNull();
  });

  it("blocks the info step until required fields are valid", async () => {
    renderPage();
    await screen.findByLabelText("Tên cửa hàng");

    fireEvent.click(screen.getByRole("button", { name: /Tiếp tục: Chọn giao diện/ }));

    expect(await screen.findByText("Vui lòng nhập tên cửa hàng.")).toBeTruthy();
    expect(screen.queryByRole("radio", { name: /Tối giản/ })).toBeNull();
  });

  it("lets the merchant pick a theme with preview and review before creating", async () => {
    renderPage();
    await screen.findByLabelText("Tên cửa hàng");
    fireEvent.change(screen.getByLabelText("Tên cửa hàng"), {
      target: { value: "Cửa hàng A" },
    });
    await waitFor(() =>
      expect(
        (screen.getByLabelText(/Tên miền phụ|Địa chỉ trang web/) as HTMLInputElement).value,
      ).toBe("cua-hang-a"),
    );
    fireEvent.click(screen.getByRole("button", { name: /Tiếp tục: Chọn giao diện/ }));

    expect(
      await screen.findByRole("img", { name: "Xem trước giao diện Tối giản cho Cửa hàng A" }),
    ).toBeTruthy();

    const fashion = screen.getByRole("radio", { name: /Thời trang/ });
    fireEvent.click(fashion);
    expect((fashion as HTMLInputElement).checked).toBe(true);
    expect(
      screen.getByRole("img", { name: "Xem trước giao diện Thời trang cho Cửa hàng A" }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Tiếp tục: Xem lại/ }));

    expect(await screen.findByText("Giao diện ban đầu")).toBeTruthy();
    expect(screen.getAllByText("Thời trang").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Cửa hàng A").length).toBeGreaterThan(0);
    expect(screen.getByText("http://cua-hang-a.localhost:3000")).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });

  it("creates the store, applies the selected theme to the new tenant home page, publishes it and links to store/admin", async () => {
    getRootDomain.mockReturnValue("tenantify.id.vn");
    localStorage.setItem("tenant_id", "stale-tenant");
    post.mockResolvedValue({
      data: {
        message: "Store created successfully.",
        data: { id: "pool-new-123" },
        meta: { store_url: "http://my-shop.tenantify.id.vn" },
      },
    });

    renderPage();
    await screen.findByLabelText("Tên cửa hàng");
    fireEvent.change(screen.getByLabelText("Tên cửa hàng"), {
      target: { value: "My Shop" },
    });
    await waitFor(() =>
      expect(
        (screen.getByLabelText(/Tên miền phụ|Địa chỉ trang web/) as HTMLInputElement).value,
      ).toBe("my-shop"),
    );
    fireEvent.click(screen.getByRole("button", { name: /Tiếp tục: Chọn giao diện/ }));
    fireEvent.click(await screen.findByRole("radio", { name: /Thời trang/ }));
    fireEvent.click(screen.getByRole("button", { name: /Tiếp tục: Xem lại/ }));
    fireEvent.click(await screen.findByRole("button", { name: /Tạo cửa hàng ngay/ }));

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledWith("/auth/stores", {
      store_id: "my-shop",
      domain: "my-shop",
      store_name: "My Shop",
    });

    const fashion = getThemeKit("fashion")!;
    await waitFor(() =>
      expect(fetchPage).toHaveBeenCalledWith("home", { tenantId: "pool-new-123" }),
    );
    await waitFor(() =>
      expect(saveDraft).toHaveBeenCalledWith(
        "home",
        expect.any(Object),
        1,
        "Trang chủ",
        { tenantId: "pool-new-123" },
      ),
    );
    const savedData = saveDraft.mock.calls[0][1] as {
      content: Array<{ type: string }>;
      root: { props: { title: string; theme: Record<string, string> } };
    };
    expect(savedData.root.props.title).toBe("Trang chủ");
    expect(savedData.root.props.theme).toEqual(fashion.palette);
    expect(JSON.stringify(savedData.content)).toContain("My Shop");
    expect(JSON.stringify(savedData.content)).toContain("ProductGrid");

    await waitFor(() =>
      expect(publishPage).toHaveBeenCalledWith("home", 2, { tenantId: "pool-new-123" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Chọn gói cước" }),
    ).toBeTruthy();
    expect(screen.getByTestId("plan-tenant").textContent).toBe("pool-new-123");
    expect(screen.getByTestId("plan-store").textContent).toBe("My Shop");
    expect(localStorage.getItem("tenant_id")).toBe("pool-new-123");

    fireEvent.click(screen.getByRole("button", { name: "Hoàn tất chọn gói" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin"));
    expect(localStorage.getItem("tenant_id")).toBe("pool-new-123");
    expect(sessionStorage.getItem("create_store_plan_resume")).toBeNull();
  });

  it("disables submit while creating and never creates a duplicate store", async () => {
    let resolvePost: (value: unknown) => void = () => {};
    post.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePost = resolve;
        }),
    );

    renderPage();
    await advanceToReview();

    const submit = screen.getByRole("button", { name: /Tạo cửa hàng ngay/ });
    fireEvent.click(submit);
    fireEvent.click(submit);

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledTimes(1);
    const busyButton = await screen.findByRole("button", { name: /Đang tạo cửa hàng/ });
    expect((busyButton as HTMLButtonElement).disabled).toBe(true);
    expect(busyButton.getAttribute("aria-busy")).toBe("true");

    resolvePost({
      data: { data: { id: "pool-busy" }, meta: { store_url: "http://my-shop.localhost" } },
    });
    expect(
      await screen.findByRole("heading", { name: "Chọn gói cước" }),
    ).toBeTruthy();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("shows a duplicate-subdomain message on a domain 422 and returns to the info step", async () => {
    post.mockRejectedValue({
      response: {
        status: 422,
        data: {
          message: "The given data was invalid.",
          errors: { domain: ["The domain has already been taken."] },
        },
      },
    });

    renderPage();
    await advanceToReview();

    fireEvent.click(screen.getByRole("button", { name: /Tạo cửa hàng ngay/ }));

    expect(await screen.findByText("The domain has already been taken.")).toBeTruthy();
    expect(screen.getByLabelText("Tên cửa hàng")).toBeTruthy();
    expect(post).toHaveBeenCalledTimes(1);
    expect(fetchPage).not.toHaveBeenCalled();
  });

  it("starts the trial through ensureStoreAccess before creating the store", async () => {
    get.mockResolvedValue({
      data: { data: { can_create_store: false, trial_available: true, status: "none" } },
    });
    const calls: string[] = [];
    post.mockImplementation(async (url: string) => {
      calls.push(url);
      if (url === "/subscription/trial") {
        return { data: { meta: { can_create_store: true, status: "trialing" } } };
      }
      return {
        data: {
          data: { id: "pool-trial" },
          meta: { store_url: "http://my-shop.localhost" },
        },
      };
    });

    renderPage();
    await advanceToReview();
    fireEvent.click(screen.getByRole("button", { name: /Tạo cửa hàng ngay/ }));

    expect(
      await screen.findByRole("heading", { name: "Chọn gói cước" }),
    ).toBeTruthy();
    expect(calls).toEqual(["/subscription/trial", "/auth/stores"]);
    expect(screen.getByTestId("plan-tenant").textContent).toBe("pool-trial");
  });

  it("refreshes state instead of redirecting into a subscription loop on 402", async () => {
    post.mockRejectedValue({
      response: { status: 402, data: { message: "Cần gói cước", code: "subscription_required" } },
    });

    renderPage();
    await advanceToReview();

    fireEvent.click(screen.getByRole("button", { name: /Tạo cửa hàng ngay/ }));

    await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(1));
    expect(replace).not.toHaveBeenCalled();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("recovers from a publish failure with a safe retry that reuses the created tenant", async () => {
    post.mockResolvedValue({
      data: {
        data: { id: "pool-partial" },
        meta: { store_url: "http://my-shop.localhost" },
      },
    });
    let savedTarget: unknown = null;
    saveDraft.mockImplementation(
      (_slug: string, data: unknown, expectedVersion: number) => {
        savedTarget = data;
        return Promise.resolve({
          ...seededHomePage,
          draft_data: data,
          draft_version: expectedVersion + 1,
          has_unpublished_changes: true,
        });
      },
    );
    let fetchCount = 0;
    fetchPage.mockImplementation(() => {
      fetchCount += 1;
      if (fetchCount === 1) {
        return Promise.resolve(seededHomePage);
      }
      return Promise.resolve({
        ...seededHomePage,
        draft_data: savedTarget,
        draft_version: 2,
        has_unpublished_changes: true,
      });
    });
    publishPage
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce({
        ...seededHomePage,
        published_version: 2,
        has_unpublished_changes: false,
      });

    renderPage();
    await advanceToReview();
    fireEvent.click(screen.getByRole("button", { name: /Tạo cửa hàng ngay/ }));

    expect(await screen.findByRole("heading", { name: "Cửa hàng đã được tạo" })).toBeTruthy();
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("chưa thiết lập xong giao diện trang chủ");
    expect(post).toHaveBeenCalledTimes(1);
    expect(saveDraft).toHaveBeenCalledTimes(1);
    expect(publishPage).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("tenant_id")).toBe("pool-partial");

    fireEvent.click(screen.getByRole("button", { name: "Thử lại thiết lập giao diện" }));

    expect(
      await screen.findByRole("heading", { name: "Chọn gói cước" }),
    ).toBeTruthy();
    expect(post).toHaveBeenCalledTimes(1);
    expect(saveDraft).toHaveBeenCalledTimes(1);
    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(fetchPage).toHaveBeenLastCalledWith("home", { tenantId: "pool-partial" });
    expect(publishPage).toHaveBeenCalledTimes(2);
    expect(publishPage).toHaveBeenLastCalledWith("home", 2, { tenantId: "pool-partial" });
    expect(localStorage.getItem("tenant_id")).toBe("pool-partial");
  });

  it("skips theme setup from a theme error and shows the plan step for the created tenant", async () => {
    post.mockResolvedValue({
      data: {
        data: { id: "pool-skip" },
        meta: { store_url: "http://my-shop.localhost" },
      },
    });
    publishPage.mockRejectedValue(new Error("network"));

    renderPage();
    await advanceToReview();
    fireEvent.click(screen.getByRole("button", { name: /Tạo cửa hàng ngay/ }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("chưa thiết lập xong giao diện trang chủ");

    fireEvent.click(screen.getByRole("button", { name: "Bỏ qua và chọn gói" }));

    expect(
      await screen.findByRole("heading", { name: "Chọn gói cước" }),
    ).toBeTruthy();
    expect(screen.getByTestId("plan-tenant").textContent).toBe("pool-skip");
    expect(post).toHaveBeenCalledTimes(1);
    expect(publishPage).toHaveBeenCalledTimes(1);
  });

  it("resumes the plan step on reload without creating a duplicate store and clears it on finish", async () => {
    post.mockResolvedValue({
      data: {
        data: { id: "pool-resume" },
        meta: { store_url: "http://my-shop.localhost" },
      },
    });

    const first = renderPage();
    await advanceToReview();
    fireEvent.click(screen.getByRole("button", { name: /Tạo cửa hàng ngay/ }));

    expect(
      await screen.findByRole("heading", { name: "Chọn gói cước" }),
    ).toBeTruthy();
    expect(post).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem("create_store_plan_resume")).not.toBeNull();
    expect(window.location.search).toContain("resume=plan");

    first.unmount();
    push.mockClear();
    replace.mockClear();

    renderPage();

    expect(
      await screen.findByRole("heading", { name: "Chọn gói cước" }),
    ).toBeTruthy();
    expect(screen.getByTestId("plan-tenant").textContent).toBe("pool-resume");
    expect(screen.getByTestId("plan-store").textContent).toBe("My Shop");
    expect(post).toHaveBeenCalledTimes(1);
    expect(fetchPage).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Hoàn tất chọn gói" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin"));
    expect(localStorage.getItem("tenant_id")).toBe("pool-resume");
    expect(sessionStorage.getItem("create_store_plan_resume")).toBeNull();
    expect(window.location.search).not.toContain("resume=plan");
  });

  it("does not resume a saved plan session for a different authenticated owner or a fresh additional store visit", async () => {
    post.mockResolvedValue({
      data: {
        data: { id: "pool-scope" },
        meta: { store_url: "http://my-shop.localhost" },
      },
    });

    const first = renderPage();
    await advanceToReview();
    fireEvent.click(screen.getByRole("button", { name: /Tạo cửa hàng ngay/ }));
    expect(
      await screen.findByRole("heading", { name: "Chọn gói cước" }),
    ).toBeTruthy();
    first.unmount();

    tokenState.current = "token-other";
    renderPage();
    expect(await screen.findByLabelText("Tên cửa hàng")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Chọn gói cước" })).toBeNull();

    cleanup();
    tokenState.current = "token-123";
    window.history.replaceState(null, "", "/");
    renderPage();
    expect(await screen.findByLabelText("Tên cửa hàng")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Chọn gói cước" })).toBeNull();
    expect(post).toHaveBeenCalledTimes(1);
  });
});
