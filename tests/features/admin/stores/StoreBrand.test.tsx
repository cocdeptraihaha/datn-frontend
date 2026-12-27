import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import StoreManagementActions from "@/components/admin/StoreManagementActions";
import api from "@/lib/api";

vi.mock("@/lib/api", () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }));
const store = { id: "shop-b", name: "Hoa", domain: "hoa.localhost", logo_media_id: 4, logo_url: "/four.png" };
function open() {
  const onRenamed = vi.fn();
  render(<StoreManagementActions store={store} onRenamed={onRenamed} onDeleted={vi.fn()} switchPending={false} switchDisabled={false} />);
  fireEvent.click(screen.getByLabelText("Sửa tên và logo Hoa"));
  return onRenamed;
}
afterEach(() => { cleanup(); vi.resetAllMocks(); });
it("opens the owner dialog, selects a public image scoped to its shop, and saves only a media ID", async () => {
  vi.mocked(api.get).mockResolvedValue({data:{data:[
    {id:10, url:"/ten.jpg", mime_type:"image/jpeg", disk:"public", alt_text:"Logo mới"},
    {id:11, url:"/private.png", mime_type:"image/png", disk:"local", alt_text:"Riêng tư"},
    {id:12, url:"/video.mp4", mime_type:"video/mp4", disk:"r2", alt_text:"Video"},
  ]}});
  vi.mocked(api.patch).mockResolvedValue({data:{data:{...store,name:"Hoa mới",logo_media_id:10,logo_url:"/ten.jpg"}}});
  const saved = open();
  fireEvent.change(screen.getByLabelText("Tên cửa hàng"),{target:{value:"  Hoa mới  "}});
  fireEvent.click(screen.getByText("Thư viện ảnh", {selector:"button"}));
  const choice = await screen.findByLabelText("Logo mới");
  expect(screen.queryByLabelText("Riêng tư")).toBeNull();
  expect(screen.queryByLabelText("Video")).toBeNull();
  fireEvent.click(choice);
  expect(api.get).toHaveBeenCalledWith("/admin/media", expect.objectContaining({headers:{"X-Tenant-Id":"shop-b"}}));
  expect(screen.getByAltText("Logo đã chọn").getAttribute("src")).toBe("/ten.jpg");
  fireEvent.click(screen.getByText("Lưu", {selector:"button"}));
  await waitFor(() => expect(saved).toHaveBeenCalledWith(expect.objectContaining({name:"Hoa mới"})));
  expect(api.patch).toHaveBeenCalledWith("/auth/stores/shop-b",{name:"Hoa mới",logo_media_id:10},expect.anything());
});
it("uploads through the quota-protected media API for the row's store, and leaves changes unapplied on cancel", async () => {
  vi.mocked(api.post).mockResolvedValue({data:{data:{id:18,url:"/uploaded.png"}}});
  open(); const file = new File(["png"],"logo.png",{type:"image/png"});
  fireEvent.change(screen.getByLabelText("Tải ảnh logo"),{target:{files:[file]}});
  await waitFor(() => expect(screen.getByAltText("Logo đã chọn").getAttribute("src")).toBe("/uploaded.png"));
  const [url,form,config] = vi.mocked(api.post).mock.calls[0];
  expect(url).toBe("/admin/media"); expect((form as FormData).get("purpose")).toBe("site_icon");
  expect(config?.headers?.["X-Tenant-Id"]).toBe("shop-b");
  fireEvent.click(screen.getByText("Hủy", {selector:"button"})); expect(api.patch).not.toHaveBeenCalled();
});
it("rejects unsupported files locally; clearing the logo explicitly sends null", async () => {
  vi.mocked(api.patch).mockResolvedValue({data:{data:{...store,logo_media_id:null,logo_url:null}}});
  const saved = open();
  fireEvent.change(screen.getByLabelText("Tải ảnh logo"),{target:{files:[new File(["svg"],"logo.svg",{type:"image/svg+xml"})]}});
  expect(await screen.findByRole("alert")).toBeTruthy(); expect(api.post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Gỡ logo", {selector:"button"}));
  fireEvent.click(screen.getByText("Lưu", {selector:"button"}));
  await waitFor(()=>expect(saved).toHaveBeenCalled());
  expect(api.patch).toHaveBeenCalledWith("/auth/stores/shop-b",{name:"Hoa",logo_media_id:null},expect.anything());
});
