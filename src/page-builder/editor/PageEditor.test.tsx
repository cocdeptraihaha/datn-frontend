import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import PageEditor from "./PageEditor";
import {
  fetchSitePage,
  publishSitePage,
  saveSitePageDraft,
} from "@/page-builder/services/site-pages";

const { puckDispatch, puckHistoryBack, puckHistoryForward, puckData, puckOnChange } = vi.hoisted(() => ({
  puckDispatch: vi.fn(),
  puckHistoryBack: vi.fn(),
  puckHistoryForward: vi.fn(),
  puckData: { current: null as unknown },
  puckOnChange: { current: null as unknown as ((data: unknown) => void) | null },
}));

vi.mock("@puckeditor/core", () => ({
  Puck: ({
    data,
    overrides,
    onChange,
  }: {
    data: unknown;
    onChange?: (data: unknown) => void;
    overrides?: {
      header?: () => React.ReactNode;
    };
  }) => {
    puckData.current = data;
    puckOnChange.current = onChange ?? null;

    return (
      <div data-testid="puck">
        {JSON.stringify(data)}
        {overrides?.header ? overrides.header() : null}
      </div>
    );
  },
  usePuck: () => ({
    appState: {
      data: puckData.current,
      ui: {
        leftSideBarVisible: true,
        rightSideBarVisible: false,
        itemSelector: null,
      },
    },
    dispatch: puckDispatch,
    history: {
      back: puckHistoryBack,
      forward: puckHistoryForward,
      hasPast: true,
      hasFuture: true,
    },
  }),
}));

vi.mock("@/components/ui/app-theme", () => ({
  AppThemeToggle: () => (
    <button
      type="button"
      role="switch"
      aria-checked={false}
      aria-label="Chuyển sang giao diện Tối"
    />
  ),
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
const publishPage = publishSitePage as unknown as Mock;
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
    fetchPage.mockImplementation(() => Promise.resolve(page));
    saveDraft.mockReset();
    publishPage.mockReset();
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

  it("hides draft and published version numbers in the header", async () => {
    fetchPage.mockResolvedValue({ ...page, draft_version: 7, published_version: 4 });

    render(<PageEditor slug="about" />);

    await waitFor(() => expect(screen.getByText(/about · Đã xuất bản/)).toBeTruthy());
    expect(screen.queryByText(/phiên bản/i)).toBeNull();
    expect(screen.queryByText(/\bv\d+\b/i)).toBeNull();
  });

  it("shows a conflict state when another tab saved a newer version", async () => {
    fetchPage.mockResolvedValue(page);
    saveDraft.mockRejectedValue({ response: { status: 409 } });

    render(<PageEditor slug="about" />);

    await waitFor(() => expect(screen.getByText("Giới thiệu")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: /Lưu nháp/ }));

    await waitFor(() => expect(screen.getByText("Xung đột phiên bản")).toBeTruthy());
    expect(screen.getByRole("button", { name: /Tải lại/ })).toBeTruthy();
    const saveButton = screen.getByRole("button", { name: "Lưu nháp" }) as HTMLButtonElement;
    expect(saveButton.disabled).toBe(true);
    expect(screen.getByText("Có xung đột phiên bản. Tải lại trước khi lưu.")).toBeTruthy();
  });

  it("keeps one Xuất bản button and publishes the saved draft version", async () => {
    fetchPage.mockResolvedValue(page);
    publishPage.mockResolvedValue({
      ...page,
      published_version: 1,
      has_unpublished_changes: false,
    });

    render(<PageEditor slug="about" />);

    await waitFor(() => expect(screen.getByText("Giới thiệu")).toBeTruthy());
    const publishButtons = screen.getAllByRole("button", { name: "Xuất bản" });
    expect(publishButtons).toHaveLength(1);

    fireEvent.click(publishButtons[0]);
    await waitFor(() => expect(publishPage).toHaveBeenCalledWith("about", 1));
  });
});

const invalidDraft = {
  content: [{ type: "ScriptBlock", props: {} }],
  root: { props: { title: "Trang" } },
};

describe("PageEditor validation", () => {
  beforeEach(() => {
    fetchPage.mockReset();
    fetchPage.mockImplementation(() => Promise.resolve(page));
    saveDraft.mockReset();
    publishPage.mockReset();
    puckOnChange.current = null;
  });

  afterEach(() => cleanup());

  it("keeps an invalid edited draft local and issues no save request", async () => {
    fetchPage.mockResolvedValue(page);

    render(<PageEditor slug="about" />);

    await waitFor(() => expect(screen.getByText("Giới thiệu")).toBeTruthy());

    // Puck reports a structurally invalid block.
    puckOnChange.current?.({ content: [{ type: "ScriptBlock", props: {} }], root: { props: {} } });

    expect(await screen.findByText("Cần sửa dữ liệu")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("Block không được phép: ScriptBlock");

    // The manual save is a no-op because the editor never sends the bad payload.
    fireEvent.click(screen.getByRole("button", { name: /Lưu nháp/ }));

    await waitFor(() => expect(screen.getByText("Cần sửa dữ liệu")).toBeTruthy());
    expect(saveDraft).not.toHaveBeenCalled();
  });

  it("recovers and saves once the invalid block is fixed", async () => {
    fetchPage.mockResolvedValue(page);
    saveDraft.mockResolvedValue({ ...page, draft_version: 2 });

    render(<PageEditor slug="about" />);

    await waitFor(() => expect(screen.getByText("Giới thiệu")).toBeTruthy());

    puckOnChange.current?.({ content: [{ type: "ScriptBlock", props: {} }], root: { props: {} } });
    expect(await screen.findByText("Cần sửa dữ liệu")).toBeTruthy();

    const fixed = {
      content: [{ type: "RichTextSection", props: { id: "block-1", title: "Mới", content: "Nội dung" } }],
      root: { props: { title: "Trang" } },
    };
    puckOnChange.current?.(fixed);

    fireEvent.click(screen.getByRole("button", { name: /Lưu nháp/ }));

    await waitFor(() => expect(saveDraft).toHaveBeenCalledWith("about", fixed, 1, "Trang"));
    await waitFor(() => expect(screen.getByText("Đã lưu")).toBeTruthy());
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("gates publish even when an already-loaded old draft is invalid", async () => {
    fetchPage.mockResolvedValue({ ...page, draft_data: invalidDraft });

    render(<PageEditor slug="about" />);

    await waitFor(() => expect(screen.getByText("Giới thiệu")).toBeTruthy());
    expect(screen.getByText("Cần sửa dữ liệu")).toBeTruthy();

    const publishButton = screen.getByRole("button", { name: /Xuất bản/ });
    expect((publishButton as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(publishButton);
    expect(publishPage).not.toHaveBeenCalled();
  });

  it("accepts legacy data, an empty draft and nested grid slots", async () => {
    const gridDraft = {
      content: [
        {
          type: "GridSection",
          props: {
            preset: "halves",
            column1: [{ type: "IconCard", props: { title: "Thẻ", href: "/pricing" } }],
          },
        },
      ],
      root: { props: { title: "Trang", theme: { primary: "#2563EB" } } },
    };

    fetchPage.mockResolvedValue({ ...page, draft_data: gridDraft });
    saveDraft.mockResolvedValue({ ...page, draft_data: gridDraft, draft_version: 2 });

    render(<PageEditor slug="about" />);

    await waitFor(() => expect(screen.getByText("Giới thiệu")).toBeTruthy());
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Lưu nháp/ }));
    await waitFor(() => expect(saveDraft).toHaveBeenCalledWith("about", gridDraft, 1, "Trang"));
  });

  it("accepts an empty draft with no blocks", async () => {
    const emptyDraft = { content: [], root: { props: { title: "Trang" } } };

    fetchPage.mockResolvedValue({ ...page, draft_data: emptyDraft });

    render(<PageEditor slug="about" />);

    await waitFor(() => expect(screen.getByText("Giới thiệu")).toBeTruthy());
    expect(screen.getByText("Đã lưu")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
describe("PageEditor unpublished changes", () => {
  beforeEach(() => {
    fetchPage.mockReset();
    fetchPage.mockImplementation(() => Promise.resolve(page));
    saveDraft.mockReset();
    puckDispatch.mockReset();
  });

  afterEach(() => cleanup());

  it("shows only the marker and selects the block", async () => {
    fetchPage.mockResolvedValue({
      ...page,
      draft_version: 9,
      has_unpublished_changes: true,
      unpublished_changes: [
        {
          kind: "modified",
          block_id: "block-1",
          block_type: "RichTextSection",
          path: ["root"],
          fields: ["title"],
        },
      ],
    });

    render(<PageEditor slug="about" />);

    expect(await screen.findByLabelText("Có 1 thay đổi chưa xuất bản")).toBeTruthy();
    expect(screen.queryByText("1 thay đổi")).toBeNull();
    expect(screen.queryByText(/\bv9\b/)).toBeNull();

    fireEvent.click(await screen.findByRole("button", { name: /Sửa/ }));

    expect(puckDispatch).toHaveBeenCalledWith({
      type: "setUi",
      ui: { itemSelector: { zone: "root:default-zone", index: 0 } },
    });
  });
});