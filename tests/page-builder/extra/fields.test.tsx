import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import api from "@/lib/api";
import { contentMediaField } from "@/page-builder/extra/fields";
import { extraEditorComponents } from "@/page-builder/extra/config";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn() },
}));

const getRequest = api.get as unknown as Mock;

describe("extra content media field", () => {
  beforeEach(() => {
    getRequest.mockReset();
  });

  it("loads tenant library images from the admin media endpoint", async () => {
    getRequest.mockResolvedValue({
      data: {
        data: [
          {
            id: 11,
            url: "http://cdn.test/team.png",
            alt_text: "Đội ngũ",
            path: "team.png",
            mime_type: "image/png",
          },
          {
            id: 12,
            url: "http://cdn.test/doc.pdf",
            alt_text: "Tài liệu",
            path: "doc.pdf",
            mime_type: "application/pdf",
          },
        ],
      },
    });

    const items = await contentMediaField.fetchList({ query: "team" });

    expect(getRequest).toHaveBeenCalledWith(
      "/admin/media",
      expect.objectContaining({
        params: expect.objectContaining({ per_page: 100, search: "team" }),
      }),
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: 11,
      label: "Đội ngũ",
      url: "http://cdn.test/team.png",
    });

    expect(contentMediaField.mapProp(items[0])).toEqual({
      mediaId: 11,
      alt: "Đội ngũ",
      media: {
        url: "http://cdn.test/team.png",
        alt_text: "Đội ngũ",
        mime_type: "image/png",
      },
    });
    expect(contentMediaField.getItemSummary(contentMediaField.mapProp(items[0]))).toBe(
      "Đội ngũ",
    );
  });

  it("maps the default item props of array fields to media-ready shapes", () => {
    const teamMembers = extraEditorComponents.TeamSection.fields?.members;
    expect(teamMembers?.type).toBe("array");
    const teamDefaultItem =
      teamMembers?.type === "array" ? teamMembers.defaultItemProps : undefined;
    expect(teamDefaultItem).toMatchObject({
      name: "Tên thành viên",
      photo: null,
    });

    const contactChannels = extraEditorComponents.ContactSection.fields?.channels;
    expect(contactChannels?.type).toBe("array");
    const channelDefaultItem =
      contactChannels?.type === "array"
        ? contactChannels.defaultItemProps
        : undefined;
    expect(channelDefaultItem).toMatchObject({
      icon: "map-pin",
      href: "",
    });
  });
});
