import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import PlatformAnnouncementBanner from "@/components/admin/PlatformAnnouncementBanner";

const mocks = vi.hoisted(() => ({
  state: {
    announcements: [] as Array<{
      id: number;
      title: string;
      body: string;
      delivered_at: string;
    }>,
    read: new Set<number>(),
    isError: false,
    isPending: false,
    markRead: vi.fn(),
  },
}));

vi.mock("@/features/admin/announcements/useAnnouncements", () => ({
  default: () => ({
    announcements: mocks.state.announcements,
    isRead: (id: number) => mocks.state.read.has(id),
    markRead: mocks.state.markRead,
    isError: mocks.state.isError,
    isPending: mocks.state.isPending,
  }),
}));

const announcementTitle = "Bảo trì hệ thống";

describe("PlatformAnnouncementBanner", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/admin/announcements");
    mocks.state.announcements = [
      {
        id: 7,
        title: announcementTitle,
        body: "Hệ thống sẽ bảo trì.",
        delivered_at: "2026-01-10T08:00:00.000Z",
      },
      {
        id: 6,
        title: "Cập nhật chính sách",
        body: "Chính sách mới.",
        delivered_at: "2026-01-05T08:00:00.000Z",
      },
    ];
    mocks.state.read = new Set<number>();
    mocks.state.isError = false;
    mocks.state.isPending = false;
    mocks.state.markRead = vi.fn();
  });

  afterEach(() => {
    cleanup();
  });

  it("hiển thị tiêu đề mới nhất chưa đọc và liên kết chi tiết", () => {
    render(<PlatformAnnouncementBanner />);

    expect(screen.getByText(announcementTitle)).toBeTruthy();
    expect(screen.queryByText("Cập nhật chính sách")).toBeNull();

    const link = screen.getByRole("link", { name: /Xem chi tiết/i });
    expect(link.getAttribute("href")).toBe("/admin/announcements#announcement-7");
  });

  it("đánh dấu đã đọc khi bấm Xem chi tiết", () => {
    render(<PlatformAnnouncementBanner />);

    fireEvent.click(screen.getByRole("link", { name: /Xem chi tiết/i }));

    expect(mocks.state.markRead).toHaveBeenCalledWith(7);
  });

  it("đánh dấu đã đọc khi bấm nút Đánh dấu đã đọc", () => {
    render(<PlatformAnnouncementBanner />);

    fireEvent.click(screen.getByRole("button", { name: /Đánh dấu đã đọc/i }));

    expect(mocks.state.markRead).toHaveBeenCalledWith(7);
  });

  it("ẩn khi tất cả thông báo đã đọc", () => {
    mocks.state.read = new Set([7, 6]);

    const { container } = render(<PlatformAnnouncementBanner />);

    expect(screen.queryByText(announcementTitle)).toBeNull();
    expect(container.firstChild).toBeNull();
  });

  it("ẩn khi hook báo lỗi", () => {
    mocks.state.isError = true;

    const { container } = render(<PlatformAnnouncementBanner />);

    expect(container.firstChild).toBeNull();
  });

  it("ẩn khi không có thông báo còn hiệu lực", () => {
    mocks.state.announcements = [];

    const { container } = render(<PlatformAnnouncementBanner />);

    expect(container.firstChild).toBeNull();
  });
});
