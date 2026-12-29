import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import StorefrontChatWidget from "@/features/ai/storefront/StorefrontChatWidget";
import { useAiChat } from "@/features/ai/useAiChat";
import customerApi from "@/lib/customerApi";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";

const identity = vi.hoisted(() => ({
  store: "nhip",
  account: null as null | { id: number },
  loading: false,
  token: null as null | string,
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useParams: () => ({ store: identity.store }),
}));
vi.mock("@/components/storefront/CustomerAuthProvider", () => ({
  useCustomerAuth: () => ({ account: identity.account, loading: identity.loading }),
}));
vi.mock("@/lib/api", () => ({ default: { post: vi.fn() } }));
vi.mock("@/lib/customerApi", () => ({
  default: { get: vi.fn(), post: vi.fn() },
  getCustomerToken: () => identity.token,
}));

const products = [
  { id: 11, slug: "ao-a", name: "Áo A", price: 100000, image_url: null },
  { id: 12, slug: "ao-b", name: "Áo B", price: 200000, image_url: null },
];
const result = (answer = "Tìm thấy sản phẩm", token: string | null = "opaque-receipt", cards = products) => ({
  data: { data: { kind: "answer", answer, products: cards, topic: "product_search", context_token: token } },
});
const sendText = async (text: string) => {
  const input = screen.getByRole("textbox", { name: "Nhập câu hỏi cho trợ lý sản phẩm" });
  fireEvent.change(input, { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Gửi câu hỏi" }));
};
const payloadAt = (index: number) => vi.mocked(customerApi.post).mock.calls[index][1] as Record<string, unknown>;

beforeEach(() => {
  identity.store = "nhip";
  identity.account = null;
  identity.loading = false;
  identity.token = null;
  vi.resetAllMocks();
  vi.mocked(customerApi.get).mockResolvedValue({ data: { data: { enabled: true } } });
  vi.mocked(customerApi.post).mockResolvedValue(result());
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("opens dynamic budget input, numbers product cards and sends only the verified receipt on follow-up", async () => {
  render(<StorefrontChatWidget />, { wrapper: QueryWrapper });
  fireEvent.click(await screen.findByRole("button", { name: "Mở trợ lý sản phẩm" }));
  fireEvent.click(screen.getByRole("button", { name: "Nhập ngân sách khác" }));
  expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("Tìm sản phẩm dưới ");
  await sendText("Tìm sản phẩm dưới 350k");
  await screen.findByText("Áo A");
  expect(payloadAt(0)).toEqual({ message: "Tìm sản phẩm dưới 350k", conversation_id: expect.stringMatching(/^[0-9a-f-]{36}$/) });
  const list = screen.getByRole("list", { name: "Sản phẩm liên quan" });
  expect(within(list).getAllByRole("listitem")).toHaveLength(2);
  expect(within(list).getByText("2.")).toBeTruthy();
  vi.mocked(customerApi.post).mockResolvedValueOnce(result("Đã chọn áo B", "second-receipt", [products[1]]));
  fireEvent.click(screen.getByRole("button", { name: "Cái thứ hai" }));
  await screen.findByText("Đã chọn áo B");
  expect(payloadAt(1)).toEqual({ message: "Cái thứ hai", conversation_id: payloadAt(0).conversation_id, context_token: "opaque-receipt" });
  expect(api.post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Bắt đầu cuộc trò chuyện mới" }));
  expect(screen.queryByText("Đã chọn áo B")).toBeNull();
  await sendText("Không quá 1,2 triệu");
  await waitFor(() => expect(customerApi.post).toHaveBeenCalledTimes(3));
  expect(payloadAt(2)).toEqual({ message: "Không quá 1,2 triệu", conversation_id: expect.any(String) });
  expect(payloadAt(2).conversation_id).not.toBe(payloadAt(0).conversation_id);
});

it("supports natural price ranges and category plus minimum without a fixed budget picker", async () => {
  render(<StorefrontChatWidget />, { wrapper: QueryWrapper });
  fireEvent.click(await screen.findByRole("button", { name: "Mở trợ lý sản phẩm" }));
  fireEvent.click(screen.getByRole("button", { name: "Nhập khoảng giá" }));
  expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("Tìm sản phẩm từ ");
  vi.mocked(customerApi.post).mockResolvedValueOnce(result("Giá từ 500.000 ₫ đến 1.000.000 ₫"));
  await sendText("từ 500 tới 1tr");
  await screen.findByText("Giá từ 500.000 ₫ đến 1.000.000 ₫");
  expect(payloadAt(0)).toEqual({ message: "từ 500 tới 1tr", conversation_id: expect.any(String) });
  await sendText("quần trên 200k");
  await waitFor(() => expect(customerApi.post).toHaveBeenCalledTimes(2));
  expect(payloadAt(1)).toEqual({ message: "quần trên 200k", conversation_id: payloadAt(0).conversation_id, context_token: "opaque-receipt" });
});

it("does not leak results or receipts after tenant or authenticated session changes", async () => {
  identity.account = { id: 5 };
  identity.token = "11|opaque";
  const view = render(<StorefrontChatWidget />, { wrapper: QueryWrapper });
  fireEvent.click(await screen.findByRole("button", { name: "Mở trợ lý sản phẩm" }));
  await sendText("Tìm sản phẩm dưới 350k");
  await screen.findByText("Áo A");
  identity.token = "12|new-session";
  view.rerender(<StorefrontChatWidget />);
  fireEvent.click(await screen.findByRole("button", { name: "Mở trợ lý sản phẩm" }));
  expect(screen.queryByText("Áo A")).toBeNull();
  await sendText("Cái thứ hai");
  await waitFor(() => expect(customerApi.post).toHaveBeenCalledTimes(2));
  expect(payloadAt(1)).not.toHaveProperty("context_token");
  expect(payloadAt(1).conversation_id).not.toBe(payloadAt(0).conversation_id);
  await screen.findByText("Áo A");
  identity.store = "other";
  identity.account = null;
  identity.token = null;
  view.rerender(<StorefrontChatWidget />);
  fireEvent.click(await screen.findByRole("button", { name: "Mở trợ lý sản phẩm" }));
  expect(screen.queryByText("Áo A")).toBeNull();
  await sendText("Tìm sản phẩm dưới 500k");
  await waitFor(() => expect(customerApi.post).toHaveBeenCalledTimes(3));
  expect(payloadAt(2)).not.toHaveProperty("context_token");
  expect(payloadAt(2).conversation_id).not.toBe(payloadAt(1).conversation_id);
});

it("expires a receipt after 15 minutes and never sends merchant credentials or raw transcripts", async () => {
  vi.useFakeTimers();
  const view = renderHook(() => useAiChat({ endpoint: "/ai/storefront/chat", errorScope: "storefront" }));
  await act(async () => { await view.result.current.send("Tìm sản phẩm dưới 350k"); });
  act(() => { vi.advanceTimersByTime(15 * 60 * 1000); });
  await act(async () => { await view.result.current.send("Cái thứ hai"); });
  expect(payloadAt(1)).toEqual({ message: "Cái thứ hai", conversation_id: payloadAt(0).conversation_id });
  expect(api.post).not.toHaveBeenCalled();
});

it("discards a pending response when new conversation is started", async () => {
  let finish!: (value: ReturnType<typeof result>) => void;
  vi.mocked(customerApi.post).mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  const view = renderHook(() => useAiChat({ endpoint: "/ai/storefront/chat", errorScope: "storefront" }));
  let oldRequest!: Promise<boolean>;
  act(() => { oldRequest = view.result.current.send("Câu hỏi cũ"); });
  act(() => { view.result.current.clear(); });
  await act(async () => { finish(result("Kết quả cũ")); await oldRequest; });
  expect(view.result.current.messages).toEqual([]);
  await act(async () => { await view.result.current.send("Câu hỏi mới"); });
  expect(payloadAt(1)).not.toHaveProperty("context_token");
  expect(payloadAt(1).conversation_id).not.toBe(payloadAt(0).conversation_id);
});

it("keeps only the new search receipt after an empty category switch and clears it on refusal", async () => {
  const view = renderHook(() => useAiChat({ endpoint: "/ai/storefront/chat", errorScope: "storefront" }));
  await act(async () => { await view.result.current.send("Tìm quần"); });
  vi.mocked(customerApi.post).mockResolvedValueOnce({
    data: { data: { kind: "empty", answer: "Không có áo phù hợp", products: [], topic: "product_search", context_token: "shirt-empty-scope" } },
  });
  await act(async () => { await view.result.current.send("Đổi sang áo dưới 100k"); });
  expect(payloadAt(1)).toMatchObject({ context_token: "opaque-receipt" });
  expect(view.result.current.messages.at(-1)?.products).toEqual([]);
  vi.mocked(customerApi.post).mockResolvedValueOnce({
    data: { data: { kind: "refusal", answer: "Danh mục không tồn tại", products: [], topic: null, context_token: null } },
  });
  await act(async () => { await view.result.current.send("Còn dưới 500k thì sao"); });
  expect(payloadAt(2)).toMatchObject({ context_token: "shirt-empty-scope" });
  await act(async () => { await view.result.current.send("Tìm áo"); });
  expect(payloadAt(3)).not.toHaveProperty("context_token");
});

it("preserves the existing merchant request shape", async () => {
  vi.mocked(api.post).mockResolvedValue({ data: { data: { kind: "answer", answer: "Tổng quan", products: [], topic: "overview" } } });
  const view = renderHook(() => useAiChat({ endpoint: "/admin/ai/chat", errorScope: "merchant", headers: { "X-Tenant-Id": "merchant-a" } }));
  await act(async () => { await view.result.current.send("Tóm tắt cửa hàng"); });
  expect(api.post).toHaveBeenCalledWith("/admin/ai/chat", { message: "Tóm tắt cửa hàng" }, { headers: { "X-Tenant-Id": "merchant-a" } });
  expect(customerApi.post).not.toHaveBeenCalled();
});


it("renders multiline assistant budget and products without HTML interpretation", async () => {
  render(<StorefrontChatWidget />, { wrapper: QueryWrapper });
  fireEvent.click(await screen.findByRole("button", { name: "Mở trợ lý sản phẩm" }));
  vi.mocked(customerApi.post).mockResolvedValueOnce(result("Tìm thấy 2 sản phẩm.\n\nBộ lọc:\n- Giá dưới 350.000 ₫\n\n1. Áo A (100.000 ₫)\n2. Áo B (200.000 ₫)"));
  await sendText("dưới 350k");
  await screen.findByText("Bộ lọc:");
  const body = screen.getByTestId("ai-message-text");
  expect(within(body).getAllByRole("list")).toHaveLength(2);
  expect(within(body).getAllByRole("listitem")).toHaveLength(3);
  expect(screen.getByRole("list", { name: "Sản phẩm liên quan" })).toBeTruthy();
});
