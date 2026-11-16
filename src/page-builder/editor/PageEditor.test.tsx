import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import PageEditor from "./PageEditor";
import {
  fetchSitePage,
  saveSitePageDraft,
} from "@/page-builder/services/site-pages";

vi.mock("@puckeditor/core", () => ({
  Puck: ({ data }: { data: unknown }) => <div data-testid="puck">{JSON.stringify(data)}</div>,
}));

vi.mock("next/link", () => ({
  default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a {...props}>{children}</a>
  ),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/page-builder/services/site-pages", () => ({
  fetchSitePage: vi.fn(),
  saveSitePageDraft: vi.fn(),
  publishSitePage: vi.fn(),
  isConflictError: (error: unknown) =>
    (error as { response?: { status?: number } })?.response?.status === 409,
}));

const fetchPage = fetchSitePage as unknown as Mock;
const saveDraft = saveSitePageDraft as unknown as Mock;

const draftData = {
  content: [
    {
      type: "RichTextSection",
      props: { id: "block-1", title: "Cũ", content: "Nội dung" },
    },
  ],
  root: { props: { title: "Trang" } },
};

const page = {
  slug: "about",
  title: "Giới thiệu",
  page_type: "content",
  draft_data: draftData,
  draft_version: 1,
  published_version: null,
  published_at: null,
  updated_at: null,
};

describe("PageEditor", () => {
  beforeEach(() => {
    fetchPage.mockReset();
    saveDraft.mockReset();
  });

  afterEach(() => cleanup());

  it("saves the loaded draft with its expected version", async () => {
    fetchPage.mockResolvedValue(page);
    saveDraft.mockResolvedValue({ ...page, draft_version: 2 });

    render(<PageEditor slug="about" />);

    await waitFor(() => expect(screen.getByText("Giới thiệu")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: /Lưu nháp/ }));

    await waitFor(() =>
      expect(saveDraft).toHaveBeenCalledWith("about", draftData, 1, "Trang"),
    );
    await waitFor(() => expect(screen.getByText("Đã lưu")).toBeTruthy());
  });

  it("shows a conflict state when another tab saved a newer version", async () => {
    fetchPage.mockResolvedValue(page);
    saveDraft.mockRejectedValue({ response: { status: 409 } });

    render(<PageEditor slug="about" />);

    await waitFor(() => expect(screen.getByText("Giới thiệu")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: /Lưu nháp/ }));

    await waitFor(() => expect(screen.getByText("Xung đột phiên bản")).toBeTruthy());
    expect(screen.getByRole("button", { name: /Tải lại/ })).toBeTruthy();
  });
});
