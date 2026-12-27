import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { toast } from "sonner";
import TransferOwnerDialog from "@/features/superadmin/tenants/detail/TransferOwnerDialog";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

const TENANT_ID = "shop-a";

const previewGet = vi.fn<typeof api.get>();
const searchUsers = vi.fn<typeof api.get>();

const searchResponse = (id: number) => ({
  data: {
    data: [
      { id: 7, name: "Chủ cũ", email: "old@example.com" },
      { id, name: `Người nhận ${id}`, email: `owner${id}@example.com` },
      { id: "9007199254740993", name: "ID không an toàn", email: "unsafe@example.com" },
    ],
  },
});

const previewResponse = (
  targetId: number,
  options: {
    tenantId?: string;
    currentOwnerId?: number;
    targetEmail?: string;
    ownershipRevision?: string | number | null;
    legacy?: boolean;
    omitRevision?: boolean;
  } = {},
) => {
  const targetEmail = options.targetEmail ?? `owner${targetId}@example.com`;
  return {
    data: {
      data: {
        tenant: { id: options.tenantId ?? TENANT_ID, name: "Shop A" },
        current_owner: {
          id: options.currentOwnerId ?? 7,
          name: "Chủ cũ",
          email: "old@example.com",
          role_after: "admin",
        },
        new_owner: {
          id: targetId,
          name: "Chủ mới",
          email: targetEmail,
          role_before: "staff",
          role_after: "owner",
        },
        confirmation: {
          target_email: targetEmail,
          ...(options.legacy
            ? {}
            : {
                requires: ["expected_owner_id", "expected_ownership_revision"],
                ...(options.omitRevision
                  ? {}
                  : { ownership_revision: options.ownershipRevision === undefined ? "0" : options.ownershipRevision }),
              }),
        },
        impact: {},
      },
    },
  };
};

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

const renderDialog = (canSearchRecipients = true) => {
  const onClose = vi.fn();
  const onDone = vi.fn();
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <TransferOwnerDialog
        tenantId={TENANT_ID}
        displayName="Shop A"
        currentOwnerId={7}
        canSearchRecipients={canSearchRecipients}
        onClose={onClose}
        onDone={onDone}
      />
    </QueryClientProvider>,
  );
  return { onClose, onDone };
};

const recipientInput = () => screen.getByRole("searchbox", { name: /Tài khoản nhận quyền quản trị/ });
const typeRecipient = (value: string) => fireEvent.change(recipientInput(), { target: { value } });
const setTarget = async (value: string) => {
  typeRecipient(`owner${value}@example.com`);
  fireEvent.click(await screen.findByRole("button", { name: new RegExp(`owner${value}@example.com`) }));
};

const previewButton = () =>
  screen.getByRole("button", { name: "Xem trước tác động" }) as HTMLButtonElement;

const confirmButton = () =>
  screen.getByRole("button", { name: "Xác nhận chuyển quyền" }) as HTMLButtonElement;

const loadPreviewFor = async (targetId: number) => {
  await setTarget(String(targetId));
  fireEvent.click(previewButton());
  await screen.findByText("Tác động dự kiến");
};

const setReason = (value: string) => {
  fireEvent.change(screen.getByLabelText(/Lý do chuyển/), {
    target: { value },
  });
};

beforeEach(() => {
  vi.resetAllMocks();
  searchUsers.mockImplementation(async (_url, config) => {
    const params = config?.params as { search?: string } | undefined;
    const match = /^owner(\d+)@example\.com$/.exec(params?.search ?? "");
    return match ? searchResponse(Number(match[1])) : { data: { data: [] } };
  });
  vi.mocked(api.get).mockImplementation((url, config) =>
    url === "/superadmin/users" ? searchUsers(url, config) : previewGet(url, config));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("TransferOwnerDialog", () => {
  it("submits expected_owner_id from the matching preview and keeps existing validations", async () => {
    previewGet.mockResolvedValue(previewResponse(25));
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });

    const { onDone } = renderDialog();
    expect(screen.getByText("Chuyển quyền quản trị cửa hàng")).toBeTruthy();
    expect(screen.getByText(/Không chuyển quyền sở hữu pháp lý của doanh nghiệp hoặc tài khoản ngân hàng/)).toBeTruthy();
    await loadPreviewFor(25);

    expect((screen.getByLabelText(/Email xác nhận/) as HTMLInputElement).value).toBe(
      "owner25@example.com",
    );
    expect(confirmButton().disabled).toBe(false);

    fireEvent.click(confirmButton());
    expect(await screen.findByText("Vui lòng nhập lý do chuyển quyền quản trị.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();

    setReason("  Chủ cũ nghỉ việc  ");
    fireEvent.click(confirmButton());

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/superadmin/tenants/shop-a/transfer-owner", {
      target_user_id: 25,
      expected_owner_id: 7,
      expected_ownership_revision: "0",
      target_email: "owner25@example.com",
      reason: "Chủ cũ nghỉ việc",
      confirm: true,
    });
    expect(toast.success).toHaveBeenCalled();
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("keeps the older backend contract working when the preview does not advertise ownership revision", async () => {
    previewGet.mockResolvedValue(previewResponse(25, { legacy: true }));
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });
    const { onDone } = renderDialog();
    await loadPreviewFor(25);
    setReason("Chuyển chủ");
    fireEvent.click(confirmButton());
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(vi.mocked(api.post).mock.calls[0][1]).not.toHaveProperty("expected_ownership_revision");
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it.each([
    { omitRevision: true },
    { ownershipRevision: null },
    { ownershipRevision: 0 },
    { ownershipRevision: "01" },
    { ownershipRevision: "0\n" },
    { ownershipRevision: "123456789012345678901" },
  ])("rejects an advertised missing or invalid revision before confirmation (%j)", async (options) => {
    previewGet.mockResolvedValue(previewResponse(25, options));
    renderDialog();
    await setTarget("25");
    fireEvent.click(previewButton());
    expect(await screen.findByText(/Dữ liệu xem trước không khớp/)).toBeTruthy();
    expect(confirmButton().disabled).toBe(true);
    expect(api.post).not.toHaveBeenCalled();
  });

  it("invalidates a stale transfer revision and sends the exact fresh revision after re-preview", async () => {
    previewGet
      .mockResolvedValueOnce(previewResponse(25, { ownershipRevision: "3" }))
      .mockResolvedValueOnce(previewResponse(25, { ownershipRevision: "9007199254740993" }));
    vi.mocked(api.post)
      .mockRejectedValueOnce({ response: { status: 422, data: { errors: { expected_ownership_revision: ["Lịch sử chuyển chủ đã thay đổi."] } } } })
      .mockResolvedValueOnce({ data: { data: {} } });
    const { onDone } = renderDialog();
    await loadPreviewFor(25);
    setReason("Chuyển chủ");
    fireEvent.click(confirmButton());
    expect(await screen.findByText(/Lịch sử chuyển quyền quản trị đã thay đổi/)).toBeTruthy();
    expect(confirmButton().disabled).toBe(true);
    expect(onDone).not.toHaveBeenCalled();
    expect(vi.mocked(api.post).mock.calls[0][1]).toHaveProperty("expected_ownership_revision", "3");
    fireEvent.click(previewButton());
    await screen.findByText("Tác động dự kiến");
    fireEvent.click(confirmButton());
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(vi.mocked(api.post).mock.calls[1][1]).toHaveProperty("expected_ownership_revision", "9007199254740993");
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("invalidates the preview and prompts for a new preview when expected_owner_id is stale", async () => {
    previewGet.mockResolvedValue(previewResponse(25));
    vi.mocked(api.post)
      .mockRejectedValueOnce({
        response: {
          status: 422,
          data: {
            message: "The expected owner id field is invalid.",
            errors: { expected_owner_id: ["Chủ sở hữu hiện tại đã thay đổi."] },
          },
        },
      })
      .mockResolvedValueOnce({ data: { data: {} } });

    const { onDone } = renderDialog();
    await loadPreviewFor(25);
    setReason("Chuyển chủ");

    fireEvent.click(confirmButton());

    expect(
      await screen.findByText(
        "Thông tin tài khoản owner hiện tại đã thay đổi. Vui lòng xem trước lại tác động trước khi chuyển quyền quản trị.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText("Tác động dự kiến")).toBeNull();
    expect(confirmButton().disabled).toBe(true);
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();

    fireEvent.click(previewButton());
    await screen.findByText("Tác động dự kiến");
    expect(confirmButton().disabled).toBe(false);
    expect(screen.queryByText(/Vui lòng xem trước lại tác động/)).toBeNull();

    fireEvent.click(confirmButton());
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(toast.success).toHaveBeenCalled();
  });

  it("clears the preview and displays the server error when tenant validation reports a concurrent change", async () => {
    previewGet.mockResolvedValue(previewResponse(25));
    vi.mocked(api.post)
      .mockRejectedValueOnce({
        response: {
          status: 422,
          data: {
            message: "Unprocessable",
            errors: {
              tenant: ["Chủ sở hữu đã thay đổi trong lúc chuyển; tải lại trước khi xác nhận."],
            },
          },
        },
      })
      .mockResolvedValueOnce({ data: { data: {} } });

    const { onDone } = renderDialog();
    await loadPreviewFor(25);
    setReason("Chuyển chủ");

    fireEvent.click(confirmButton());

    expect(
      await screen.findByText("Chủ sở hữu đã thay đổi trong lúc chuyển; tải lại trước khi xác nhận."),
    ).toBeTruthy();
    expect(screen.queryByText("Tác động dự kiến")).toBeNull();
    expect(confirmButton().disabled).toBe(true);
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();

    fireEvent.click(previewButton());
    await screen.findByText("Tác động dự kiến");
    expect(confirmButton().disabled).toBe(false);

    fireEvent.click(confirmButton());
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(toast.success).toHaveBeenCalled();
  });

  it("clears the preview and displays the server error when target_user_id validation fails", async () => {
    previewGet.mockResolvedValue(previewResponse(25));
    vi.mocked(api.post).mockRejectedValueOnce({
      response: {
        status: 422,
        data: {
          message: "Unprocessable",
          errors: { target_user_id: ["Tài khoản mới trùng chủ hiện tại."] },
        },
      },
    });

    renderDialog();
    await loadPreviewFor(25);
    setReason("Chuyển chủ");

    fireEvent.click(confirmButton());

    expect(await screen.findByText("Tài khoản mới trùng chủ hiện tại.")).toBeTruthy();
    expect(screen.queryByText("Tác động dự kiến")).toBeNull();
    expect(confirmButton().disabled).toBe(true);
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it("searches authorized unlocked accounts by email and never exposes current owner or unsafe IDs", async () => {
    renderDialog();
    expect(api.get).not.toHaveBeenCalled();
    expect(previewButton().disabled).toBe(true);

    typeRecipient("owner25@example.com");
    const result = await screen.findByRole("button", { name: /Người nhận 25 owner25@example.com/ });
    expect(searchUsers).toHaveBeenCalledWith("/superadmin/users", {
      params: { search: "owner25@example.com", locked: false, per_page: 10 },
    });
    expect(screen.queryByRole("button", { name: /old@example.com|unsafe@example.com/ })).toBeNull();
    expect(previewButton().disabled).toBe(true);
    fireEvent.click(result);
    expect(previewButton().disabled).toBe(false);
    expect(confirmButton().disabled).toBe(true);
    expect(previewGet).not.toHaveBeenCalled();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("does not reveal candidate accounts without users.view", () => {
    renderDialog(false);
    expect(screen.getByText("Bạn không có quyền tìm tài khoản.")).toBeTruthy();
    expect((recipientInput() as HTMLInputElement).disabled).toBe(true);
    expect(previewButton().disabled).toBe(true);
    expect(api.get).not.toHaveBeenCalled();
  });

  it("rejects a preview whose current owner ID is not a safe integer", async () => {
    previewGet.mockResolvedValue(
      previewResponse(25, { currentOwnerId: Number.MAX_SAFE_INTEGER + 1 }),
    );

    renderDialog();
    await setTarget("25");
    fireEvent.click(previewButton());

    expect(await screen.findByText(/Dữ liệu xem trước không khớp/)).toBeTruthy();
    expect(screen.queryByText("Tác động dự kiến")).toBeNull();
    expect(confirmButton().disabled).toBe(true);
    expect(api.post).not.toHaveBeenCalled();
  });

  it("clears the preview and requires a new preview after the target changes", async () => {
    previewGet.mockImplementation(async (_url: string, config?: unknown) => {
      const targetId = Number(
        (config as { params?: { target_user_id?: number } } | undefined)?.params?.target_user_id,
      );
      return previewResponse(targetId);
    });
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });

    renderDialog();
    await loadPreviewFor(25);
    expect((screen.getByLabelText(/Email xác nhận/) as HTMLInputElement).value).toBe(
      "owner25@example.com",
    );

    typeRecipient("owner26@example.com");
    expect((screen.getByLabelText(/Email xác nhận/) as HTMLInputElement).value).toBe("");
    expect(screen.queryByText("Tác động dự kiến")).toBeNull();
    expect(confirmButton().disabled).toBe(true);
    fireEvent.click(confirmButton());
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.click(await screen.findByRole("button", { name: /owner26@example.com/ }));
    fireEvent.click(previewButton());
    await screen.findByText("Tác động dự kiến");
    expect((screen.getByLabelText(/Email xác nhận/) as HTMLInputElement).value).toBe(
      "owner26@example.com",
    );

    setReason("Đổi chủ");
    fireEvent.click(confirmButton());
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith(
      "/superadmin/tenants/shop-a/transfer-owner",
      expect.objectContaining({ target_user_id: 26, expected_owner_id: 7 }),
    );
  });

  it("ignores out-of-order preview responses from an earlier target", async () => {
    const first = deferred<ReturnType<typeof previewResponse>>();
    const second = deferred<ReturnType<typeof previewResponse>>();
    previewGet
      .mockImplementationOnce(() => first.promise as never)
      .mockImplementationOnce(() => second.promise as never);
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });

    renderDialog();
    await setTarget("25");
    fireEvent.click(previewButton());

    await setTarget("26");
    fireEvent.click(previewButton());

    await act(async () => {
      second.resolve(previewResponse(26));
    });
    expect(await screen.findByText("Tác động dự kiến")).toBeTruthy();
    expect((screen.getByLabelText(/Email xác nhận/) as HTMLInputElement).value).toBe(
      "owner26@example.com",
    );

    await act(async () => {
      first.resolve(previewResponse(25));
    });
    expect((screen.getByLabelText(/Email xác nhận/) as HTMLInputElement).value).toBe(
      "owner26@example.com",
    );
    expect(confirmButton().disabled).toBe(false);

    setReason("Đổi chủ");
    fireEvent.click(confirmButton());
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith(
      "/superadmin/tenants/shop-a/transfer-owner",
      expect.objectContaining({ target_user_id: 26, expected_owner_id: 7 }),
    );
  });

  it("rejects a preview that belongs to another tenant", async () => {
    previewGet.mockResolvedValue(previewResponse(25, { tenantId: "other-shop" }));

    renderDialog();
    await setTarget("25");
    fireEvent.click(previewButton());

    expect(await screen.findByText(/Dữ liệu xem trước không khớp/)).toBeTruthy();
    expect(screen.queryByText("Tác động dự kiến")).toBeNull();
    expect(confirmButton().disabled).toBe(true);
    expect(api.post).not.toHaveBeenCalled();
  });

  it("rejects a preview for a different target", async () => {
    previewGet.mockResolvedValue(previewResponse(99));

    renderDialog();
    await setTarget("25");
    fireEvent.click(previewButton());

    expect(await screen.findByText(/Dữ liệu xem trước không khớp/)).toBeTruthy();
    expect(screen.queryByText("Tác động dự kiến")).toBeNull();
    expect(confirmButton().disabled).toBe(true);
    expect(api.post).not.toHaveBeenCalled();
  });
});
