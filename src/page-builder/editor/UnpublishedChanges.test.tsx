import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import UnpublishedChanges, { findBlockSelector } from "./UnpublishedChanges";
import type { SitePageChange } from "@/page-builder/types";

vi.mock("@puckeditor/core", () => ({
  usePuck: () => ({ appState: { data: {} }, dispatch: vi.fn() }),
}));

const data = {
  content: [
    {
      type: "GridSection",
      props: {
        id: "grid-1",
        column2: [{ type: "IconCard", props: { id: "icon-1", title: "Thẻ" } }],
      },
    },
  ],
};

const changes: SitePageChange[] = [
  {
    kind: "modified",
    block_id: "icon-1",
    block_type: "IconCard",
    path: ["GridSection", "column2"],
    fields: ["iconImage"],
  },
  {
    kind: "removed",
    block_id: "gone-1",
    block_type: "IconCard",
    path: ["GridSection", "column1"],
    fields: [],
  },
  {
    kind: "modified",
    block_id: null,
    block_type: null,
    path: ["root"],
    fields: ["theme.primary"],
  },
];

describe("UnpublishedChanges", () => {
  afterEach(() => cleanup());

  it("finds blocks inside named grid slots", () => {
    expect(findBlockSelector(data, "grid-1")).toEqual({ zone: "root:default-zone", index: 0 });
    expect(findBlockSelector(data, "icon-1")).toEqual({ zone: "grid-1:column2", index: 0 });
    expect(findBlockSelector(data, "missing")).toBeNull();
  });

  it("shows paths parent-first, marks removed blocks, and leaves root changes unmarked", () => {
    const onSelect = vi.fn();

    render(<UnpublishedChanges changes={changes} data={data} onSelect={onSelect} />);

    // Only ! is visible; the count stays in the accessible name.
    const summary = screen.getByLabelText("Có 3 thay đổi chưa xuất bản");
    expect(summary).toBeTruthy();
    expect(summary.className).toContain("--app-warning");
    expect(summary.className).toContain("--app-focus");
    expect(screen.queryByText("3 thay đổi")).toBeNull();
    expect(screen.getByText("Thay đổi chưa xuất bản").parentElement?.className).toContain(
      "--app-popover",
    );

    expect(screen.getByText(/Lưới bố cục › Cột 2 › Thẻ icon · Ảnh icon/)).toBeTruthy();
    expect(screen.getByText(/Trang · Màu thương hiệu/)).toBeTruthy();
    expect(screen.queryByText("không còn")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Sửa/ }));
    expect(onSelect).toHaveBeenCalledWith({ zone: "grid-1:column2", index: 0 });
    expect(screen.getByText("đã xóa")).toBeTruthy();
  });
});