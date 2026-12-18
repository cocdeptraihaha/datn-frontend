import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import customerApi, { getCustomerToken } from "@/lib/customerApi";
import { QueryWrapper } from "@/test-utils";
import { ProductReviews } from "./ProductReviews";

const { openLogin } = vi.hoisted(() => ({ openLogin: vi.fn() }));

vi.mock("./CustomerLoginProvider", () => ({
  useCustomerLogin: () => ({ openLogin }),
  useOptionalCustomerLogin: () => ({ openLogin }),
}));
vi.mock("@/lib/customerApi", () => ({
  default: { post: vi.fn() },
  getCustomerToken: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("@/lib/queries", async () => {
  const actual = await vi.importActual<typeof import("@/lib/queries")>("@/lib/queries");
  return {
    ...actual,
    useProductReviewsQuery: () => ({
      data: {
        data: [],
        meta: { average_rating: 4, total_reviews: 0 },
      },
      isPending: false,
    }),
    queryKeys: { reviews: (id: number | string) => ["reviews", String(id)] },
  };
});

const getToken = getCustomerToken as unknown as ReturnType<typeof vi.fn>;
const post = customerApi.post as unknown as ReturnType<typeof vi.fn>;

const renderReviews = () =>
  render(
    <QueryWrapper>
      <ProductReviews productId={7} />
    </QueryWrapper>,
  );

afterEach(cleanup);

describe("ProductReviews", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getToken.mockReturnValue("token-123");
  });

  it("blocks an empty comment client-side without posting", async () => {
    renderReviews();
    fireEvent.click(screen.getByRole("button", { name: "Viết đánh giá" }));
    fireEvent.click(screen.getByRole("button", { name: "Gửi đánh giá" }));

    expect(await screen.findByText("Vui lòng nhập cảm nhận của bạn.")).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });

  it("posts rating and trimmed comment when authenticated", async () => {
    post.mockResolvedValue({ data: { data: {} } });
    vi.spyOn(window, "alert").mockImplementation(() => {});

    renderReviews();
    fireEvent.click(screen.getByRole("button", { name: "Viết đánh giá" }));
    fireEvent.change(screen.getByLabelText("Cảm nhận của bạn"), {
      target: { value: "  Rất tốt  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Gửi đánh giá" }));

    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/customer/products/7/reviews", {
      rating: 5,
      comment: "Rất tốt",
    });
  });

  it("opens login and does not post when there is no customer token", async () => {
    getToken.mockReturnValue(null);

    renderReviews();
    fireEvent.click(screen.getByRole("button", { name: "Viết đánh giá" }));
    fireEvent.change(screen.getByLabelText("Cảm nhận của bạn"), {
      target: { value: "Hay" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Gửi đánh giá" }));

    await waitFor(() => expect(openLogin).toHaveBeenCalled());
    expect(post).not.toHaveBeenCalled();
  });

  it("tokens the review form controls with the tenant palette", () => {
    renderReviews();

    const trigger = screen.getByRole("button", { name: "Viết đánh giá" });
    expect(trigger.className).toContain("bg-tenant-accent");
    expect(trigger.className).toContain("text-tenant-accent-foreground");

    fireEvent.click(trigger);
    const textarea = screen.getByLabelText("Cảm nhận của bạn");
    expect(textarea.className).toContain("bg-tenant-surface");
    expect(textarea.className).toContain("text-tenant-foreground");
    expect(textarea.className).toContain("border-tenant-foreground/10");
    expect(screen.getByText("Chất lượng sản phẩm").className).toContain("text-tenant-foreground");
  });

  it("uses mobile touch targets and 16px form text", () => {
    renderReviews();

    const trigger = screen.getByRole("button", { name: "Viết đánh giá" });
    expect(trigger.className).toContain("max-sm:min-h-12");
    expect(trigger.className).toContain("max-sm:w-full");
    expect(trigger.className).toContain("max-sm:text-base");

    fireEvent.click(trigger);

    const textarea = screen.getByLabelText("Cảm nhận của bạn");
    expect(textarea.className).toContain("max-sm:text-base");
    const submit = screen.getByRole("button", { name: "Gửi đánh giá" });
    expect(submit.className).toContain("max-sm:min-h-12");
    expect(submit.className).toContain("max-sm:text-base");
    const ratingField = screen.getByText("Chất lượng sản phẩm").parentElement;
    expect(ratingField?.className).toContain("max-sm:[&_button]:min-h-11");
  });
});
