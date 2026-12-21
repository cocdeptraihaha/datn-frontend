"use client";

import { useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapEntity } from "@/lib/apiEnvelope";

export type ReturnableItem = {
  id: number;
  variant_id?: number | null;
  quantity: number;
  returnable_quantity?: number;
  product_name?: string;
  variant_title?: string | null;
  sku?: string | null;
};

type ReturnWriteError = {
  response?: { status?: number; data?: { message?: string } };
} | null;

const isAmbiguousWriteError = (error: unknown) => {
  const status = (error as ReturnWriteError)?.response?.status;
  return typeof status !== "number" || status === 0 || status >= 500;
};

const errorMessage = (error: unknown, fallback: string) =>
  (error as ReturnWriteError)?.response?.data?.message || fallback;

const createUuid = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const value = Math.floor(Math.random() * 16);
    const hex = char === "x" ? value : (value & 0x3) | 0x8;
    return hex.toString(16);
  });
};

const fileSignature = (images: Array<{ file: File }>) =>
  images
    .map(({ file }) => `${file.name}:${file.size}:${file.lastModified}`)
    .join("|");
type ReturnBody = {
  reason: string;
  status: "restocked";
  image_media_ids: number[];
  items: Array<{ order_item_id: number; quantity: number }>;
  idempotency_key: string;
};

type ReturnAttempt = {
  signature: string;
  body: ReturnBody;
};

type Selection = {
  items: Array<{ order_item_id: number; quantity: number }>;
  invalid: boolean;
};

const buildSelection = (
  items: ReturnableItem[],
  quantities: Record<number, string>,
): Selection => {
  const selected: Array<{ order_item_id: number; quantity: number }> = [];
  let invalid = false;
  for (const item of items) {
    const raw = (quantities[item.id] ?? "0").trim();
    if (raw === "") {
      invalid = true;
      continue;
    }
    const quantity = Number(raw);
    const remaining = Math.max(0, Number(item.returnable_quantity ?? 0));
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > remaining) {
      invalid = true;
      continue;
    }
    if (quantity > 0) {
      selected.push({ order_item_id: item.id, quantity });
    }
  }
  selected.sort((a, b) => a.order_item_id - b.order_item_id);
  return { items: selected, invalid };
};

export default function useOrderReturnEvidence({
  items,
  orderNumber,
  allowed,
}: {
  items: ReturnableItem[];
  orderNumber: string;
  allowed: boolean;
}) {
  const { identifier } = useParams();
  const queryClient = useQueryClient();
  const [rmaFiles, setRmaFiles] = useState<
    Array<{ file: File; preview: string }>
  >([]);
  const rmaInputRef = useRef<HTMLInputElement>(null);
  const [quantities, setQuantities] = useState<Record<number, string>>({});
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const submittingRef = useRef(false);
  const attemptRef = useRef<ReturnAttempt | null>(null);
  const handleRmaFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setFormError(null);
    setRmaFiles((prev) =>
      [
        ...prev,
        ...files.map((file) => ({
          file,
          preview: URL.createObjectURL(file),
        })),
      ].slice(0, 5),
    );
    e.target.value = "";
  };

  const removeRmaFile = (index: number) => {
    URL.revokeObjectURL(rmaFiles[index].preview);
    setRmaFiles(rmaFiles.filter((_, i) => i !== index));
    setFormError(null);
  };

  const setQuantity = (itemId: number, value: string) => {
    setQuantities((prev) => ({ ...prev, [itemId]: value }));
    setFormError(null);
  };

  const updateReason = (value: string) => {
    setReason(value);
    setFormError(null);
  };

  const selection = buildSelection(items, quantities);
  const trimmedReason = reason.trim();
  const validationMessage = selection.invalid
    ? "Số lượng trả không hợp lệ."
    : selection.items.length === 0
      ? "Chọn ít nhất một sản phẩm để trả về kho."
      : trimmedReason === ""
        ? "Vui lòng nhập lý do trả hàng."
        : null;

  const submitReturn = async () => {
    if (submittingRef.current || !allowed) return;
    const { items: selected, invalid } = buildSelection(items, quantities);
    const reasonValue = reason.trim();
    if (invalid) {
      setFormError("Số lượng trả không hợp lệ.");
      return;
    }
    if (selected.length === 0) {
      setFormError("Chọn ít nhất một sản phẩm để trả về kho.");
      return;
    }
    if (reasonValue === "") {
      setFormError("Vui lòng nhập lý do trả hàng.");
      return;
    }
    submittingRef.current = true;
    setIsSubmitting(true);
    setFormError(null);
    try {
      const signature = JSON.stringify({
        reason: reasonValue,
        status: "restocked",
        files: fileSignature(rmaFiles),
        items: selected,
      });
      let attempt = attemptRef.current;
      if (!attempt || attempt.signature !== signature) {
        const key = createUuid();
        const imageMediaIds: number[] = [];
        for (const { file } of rmaFiles) {
          const mediaData = new FormData();
          mediaData.append("file", file);
          mediaData.append("alt_text", `Return ${orderNumber}`);
          const mediaRes = await api.post("/admin/media", mediaData, {
            headers: { "Content-Type": "multipart/form-data" },
          });
          const mediaId = unwrapEntity<{ id: number }>(mediaRes.data)?.id;
          if (typeof mediaId !== "number") {
            throw {
              response: {
                status: 422,
                data: {
                  message:
                    "Không nhận được mã ảnh minh chứng từ máy chủ. Vui lòng thử lại.",
                },
              },
            };
          }
          imageMediaIds.push(mediaId);
        }
        attempt = {
          signature,
          body: {
            reason: reasonValue,
            status: "restocked",
            image_media_ids: imageMediaIds,
            items: selected,
            idempotency_key: key,
          },
        };
        attemptRef.current = attempt;
      }
      await api.post(`/admin/orders/${identifier}/returns`, attempt.body);
      attemptRef.current = null;
      rmaFiles.forEach((image) => URL.revokeObjectURL(image.preview));
      setRmaFiles([]);
      setQuantities({});
      setReason("");
      toast.success("Đã trả hàng về kho");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "orders"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "products"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "inventory/levels"] }),
        queryClient.invalidateQueries({ queryKey: ["products"] }),
        queryClient.invalidateQueries({ queryKey: ["categories"] }),
      ]);
    } catch (error: unknown) {
      if (isAmbiguousWriteError(error)) {
        setFormError(
          "Không xác nhận được phản hồi từ máy chủ. Bấm gửi lại để thử lại an toàn.",
        );
        toast.error(
          "Không xác nhận được phản hồi từ máy chủ. Có thể gửi lại an toàn.",
        );
      } else {
        attemptRef.current = null;
        const message = errorMessage(error, "Không thể trả hàng về kho");
        setFormError(message);
        toast.error(message);
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return {
    rmaFiles,
    rmaInputRef,
    handleRmaFiles,
    removeRmaFile,
    quantities,
    setQuantity,
    reason,
    updateReason,
    isSubmitting,
    formError,
    validationMessage,
    submitReturn,
  };
}

export type OrderReturnState = ReturnType<typeof useOrderReturnEvidence>;