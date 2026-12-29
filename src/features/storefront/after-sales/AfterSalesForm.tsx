"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  ImagePlus,
  Loader2,
  Minus,
  Plus,
  Send,
  Trash2,
  Video,
  X,
} from "lucide-react";
import { formatMoney, parseVndAmount } from "@/lib/format";
import {
  AFTER_SALES_TYPES,
  EVIDENCE_LIMITS,
  FALLBACK_BANKS,
  buildAfterSalesPayload,
  buildShippingAddress,
  computeSelectedValue,
  exchangeOptionLabel,
  formatFileSize,
  isAfterSalesRefundType,
  isExchangeOptionAvailable,
  itemDisplayLabel,
  lineValueForQuantity,
  normalizeExchangeAttributes,
  reasonOptionsForType,
  validateAfterSales,
  validateEvidenceSelection,
  type AfterSalesOptions,
  type AfterSalesOrderItemOption,
  type AfterSalesSubmitPayload,
  type AfterSalesType,
} from "./afterSales";

const inputClass =
  "min-h-11 w-full min-w-0 rounded-lg border border-tenant-foreground/10 bg-tenant-surface px-3 py-2 text-sm text-tenant-foreground placeholder:text-tenant-foreground/50 focus:outline-none focus:ring-2 focus:ring-tenant-primary disabled:cursor-not-allowed disabled:opacity-60";

const secondaryButtonClass =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-tenant-foreground/10 bg-tenant-surface px-3 py-2 text-sm font-medium text-tenant-foreground transition hover:bg-tenant-background focus:outline-none focus:ring-2 focus:ring-tenant-primary disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto";

const primaryButtonClass =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-tenant-primary px-4 py-2 text-sm font-semibold text-tenant-primary-foreground shadow-sm transition hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-tenant-primary focus:ring-offset-2 focus:ring-offset-tenant-surface disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto";

type SelectedEvidence = { file: File; url: string };

type SelectionMap = Record<string, { selected: boolean; quantity: number }>;

interface AfterSalesFormProps {
  orderNumber?: string;
  options: AfterSalesOptions;
  submitting: boolean;
  serverError?: string | null;
  onSubmit: (
    payload: AfterSalesSubmitPayload,
    evidence: { images: File[]; video: File | null },
  ) => void | Promise<void>;
  onCancel: () => void;
}

function ExchangeVariantSelect({
  item,
  value,
  onChange,
  disabled,
  idPrefix,
}: {
  item: AfterSalesOrderItemOption;
  value: string;
  onChange: (variantId: string) => void;
  disabled: boolean;
  idPrefix: string;
}) {
  const available = useMemo(
    () =>
      (item.exchange_options ?? []).filter(isExchangeOptionAvailable),
    [item.exchange_options],
  );
  const attributeNames = useMemo(() => {
    const names: string[] = [];
    for (const option of available) {
      for (const attribute of normalizeExchangeAttributes(option)) {
        if (!names.includes(attribute.name)) names.push(attribute.name);
      }
    }
    return names;
  }, [available]);

  const selectedOption = available.find(
    (option) => String(option.variant_id) === String(value),
  );

  if (available.length === 0) {
    return (
      <p className="text-xs text-amber-700">
        Không còn phân loại thay thế đủ điều kiện cho sản phẩm này.
      </p>
    );
  }

  if (attributeNames.length === 0) {
    const selectId = `${idPrefix}-variant-${item.order_item_id}`;
    return (
      <div className="min-w-0 space-y-1">
        <label
          htmlFor={selectId}
          className="block text-xs font-medium text-tenant-foreground/80"
        >
          Phân loại muốn đổi
        </label>
        <select
          id={selectId}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          className={inputClass}
        >
          <option value="">Chọn phân loại</option>
          {available.map((option) => (
            <option
              key={String(option.variant_id)}
              value={String(option.variant_id)}
            >
              {exchangeOptionLabel(option)}
            </option>
          ))}
        </select>
      </div>
    );
  }

  const currentAttributes: Record<string, string> = {};
  if (selectedOption) {
    for (const attribute of normalizeExchangeAttributes(selectedOption)) {
      currentAttributes[attribute.name] = attribute.value;
    }
  }

  const handleAttributeChange = (name: string, nextValue: string) => {
    const nextAttributes = { ...currentAttributes, [name]: nextValue };
    const exact = available.find((option) => {
      const attributes = normalizeExchangeAttributes(option);
      const map: Record<string, string> = {};
      for (const attribute of attributes) map[attribute.name] = attribute.value;
      return Object.entries(nextAttributes).every(
        ([key, val]) => !val || map[key] === val,
      );
    });
    const fallback = available.find((option) =>
      normalizeExchangeAttributes(option).some(
        (attribute) => attribute.name === name && attribute.value === nextValue,
      ),
    );
    const match = exact ?? fallback;
    onChange(match ? String(match.variant_id) : "");
  };

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {attributeNames.map((name) => {
        const values = Array.from(
          new Set(
            available.flatMap((option) =>
              normalizeExchangeAttributes(option)
                .filter((attribute) => attribute.name === name)
                .map((attribute) => attribute.value),
            ),
          ),
        );
        const selectId = `${idPrefix}-variant-${item.order_item_id}-${name}`;
        return (
          <div key={name} className="min-w-0 space-y-1">
            <label
              htmlFor={selectId}
              className="block text-xs font-medium text-tenant-foreground/80"
            >
              {name} muốn đổi
            </label>
            <select
              id={selectId}
              value={currentAttributes[name] ?? ""}
              onChange={(event) =>
                handleAttributeChange(name, event.target.value)
              }
              disabled={disabled}
              className={inputClass}
            >
              <option value="">Chọn {name.toLowerCase()}</option>
              {values.map((optionValue) => (
                <option key={optionValue} value={optionValue}>
                  {optionValue}
                </option>
              ))}
            </select>
          </div>
        );
      })}
    </div>
  );
}

export default function AfterSalesForm({
  orderNumber,
  options,
  submitting,
  serverError,
  onSubmit,
  onCancel,
}: AfterSalesFormProps) {
  const idPrefix = `after-sales-${orderNumber ?? "order"}`;
  const items = useMemo(
    () =>
      (options.returnable_items ?? []).filter(
        (item) => Number(item.available_quantity ?? 0) > 0,
      ),
    [options.returnable_items],
  );
  const addresses = useMemo(
    () => options.addresses ?? [],
    [options.addresses],
  );
  const banks = useMemo(() => {
    const provided = (options.banks ?? []).filter(
      (bank) => bank && bank.code && bank.name,
    );
    return provided.length > 0 ? provided : FALLBACK_BANKS;
  }, [options.banks]);
  const refundableDong = Math.max(0, Number(options.refundable_dong ?? 0));
  const eligibleTypes = useMemo<AfterSalesType[]>(() => {
    const allowed = (options.eligible_types ?? []).filter((value) =>
      AFTER_SALES_TYPES.some((option) => option.value === value),
    );
    return allowed.length > 0
      ? allowed
      : AFTER_SALES_TYPES.map((option) => option.value);
  }, [options.eligible_types]);
  const defaultType: AfterSalesType = eligibleTypes.includes("return_refund")
    ? "return_refund"
    : (eligibleTypes[0] ?? "refund_only");

  const [type, setType] = useState<AfterSalesType>(defaultType);
  const [reasonCode, setReasonCode] = useState("");
  const [reasonNote, setReasonNote] = useState("");
  const [selection, setSelection] = useState<SelectionMap>(() => {
    const initial: SelectionMap = {};
    for (const item of options.returnable_items ?? []) {
      initial[String(item.order_item_id)] = { selected: false, quantity: 0 };
    }
    return initial;
  });
  const [replacements, setReplacements] = useState<Record<string, string>>({});
  const [amountMode, setAmountMode] = useState<"computed" | "custom">("computed");
  const [customAmount, setCustomAmount] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankAccountHolder, setBankAccountHolder] = useState("");
  const [shippingAddressId, setShippingAddressId] = useState(() => {
    const defaultAddress =
      addresses.find((address) => address.is_default) ?? addresses[0];
    return defaultAddress ? String(defaultAddress.id) : "";
  });
  const [images, setImages] = useState<SelectedEvidence[]>([]);
  const [video, setVideo] = useState<SelectedEvidence | null>(null);
  const [evidenceError, setEvidenceError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [touched, setTouched] = useState({
    reason: false,
    items: false,
    replacements: false,
    shippingAddress: false,
    amount: false,
    bank: false,
    confirmed: false,
  });
  const touch = (key: keyof typeof touched) => {
    setTouched((current) =>
      current[key] ? current : { ...current, [key]: true },
    );
  };

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const evidenceRef = useRef<{
    images: SelectedEvidence[];
    video: SelectedEvidence | null;
  }>({ images, video });

  useEffect(() => {
    evidenceRef.current = { images, video };
  }, [images, video]);

  useEffect(
    () => () => {
      for (const image of evidenceRef.current.images) {
        URL.revokeObjectURL(image.url);
      }
      if (evidenceRef.current.video) {
        URL.revokeObjectURL(evidenceRef.current.video.url);
      }
    },
    [],
  );

  const handleTypeChange = (nextType: AfterSalesType) => {
    setType(nextType);
    setReasonCode("");
    setReasonNote("");
    setConfirmed(false);
    setTouched((current) => ({
      ...current,
      reason: false,
      replacements: false,
      shippingAddress: false,
      amount: false,
      bank: false,
      confirmed: false,
    }));
  };

  const toggleItem = (item: AfterSalesOrderItemOption, checked: boolean) => {
    const key = String(item.order_item_id);
    const max = Math.max(1, Number(item.available_quantity ?? 1));
    setSelection((current) => ({
      ...current,
      [key]: { selected: checked, quantity: checked ? Math.min(1, max) : 0 },
    }));
    touch("items");
    if (!checked) {
      setReplacements((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
    }
  };

  const setItemQuantity = (item: AfterSalesOrderItemOption, next: number) => {
    const key = String(item.order_item_id);
    const max = Math.max(1, Number(item.available_quantity ?? 1));
    const clamped = Math.max(0, Math.min(max, next));
    setSelection((current) => ({
      ...current,
      [key]: { selected: clamped > 0, quantity: clamped },
    }));
    touch("items");
  };

  const handleImageSelect = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const nextImages = Array.from(files);
    const error = validateEvidenceSelection(
      images.map((entry) => entry.file),
      video?.file ?? null,
      nextImages,
      null,
    );
    if (error) {
      setEvidenceError(error);
      return;
    }
    setEvidenceError(null);
    setImages((current) => [
      ...current,
      ...nextImages.map((file) => ({
        file,
        url: URL.createObjectURL(file),
      })),
    ]);
  };

  const handleVideoSelect = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const error = validateEvidenceSelection(
      images.map((entry) => entry.file),
      null,
      [],
      file,
    );
    if (error) {
      setEvidenceError(error);
      return;
    }
    setEvidenceError(null);
    if (video) URL.revokeObjectURL(video.url);
    setVideo({ file, url: URL.createObjectURL(file) });
  };

  const removeImage = (index: number) => {
    setImages((current) => {
      const target = current[index];
      if (target) URL.revokeObjectURL(target.url);
      return current.filter((_, position) => position !== index);
    });
    setEvidenceError(null);
  };

  const removeVideo = () => {
    if (video) URL.revokeObjectURL(video.url);
    setVideo(null);
    setEvidenceError(null);
  };

  const selectedValueDong = computeSelectedValue(items, selection);
  const refundMaxDong = Math.min(selectedValueDong, refundableDong);
  const parsedCustomAmount = parseVndAmount(customAmount);
  const showRefundSection = isAfterSalesRefundType(type);
  const reasonOptions = reasonOptionsForType(type, options.reason_codes);
  const selectedAddress =
    addresses.find(
      (address) => String(address.id) === String(shippingAddressId),
    ) ?? null;
  const shippingAddress = selectedAddress
    ? buildShippingAddress(selectedAddress)
    : null;

  const validation = validateAfterSales({
    type,
    reasonCode,
    reasonNote,
    items,
    selection,
    replacements,
    amountMode,
    selectedValueDong,
    refundableDong,
    customAmountRaw: customAmount,
    customAmountDong: parsedCustomAmount,
    bankName,
    bankAccountNumber,
    bankAccountHolder,
    shippingAddress,
    evidenceError,
    confirmed,
  });

  const handleSubmit = () => {
    if (!validation.valid || submitting) return;
    const payload = buildAfterSalesPayload({
      type,
      reasonCode,
      reasonNote,
      items,
      selection,
      replacements,
      amountMode,
      selectedValueDong,
      customAmountDong: parsedCustomAmount,
      bankName,
      bankAccountNumber,
      bankAccountHolder,
      shippingAddress,
      confirmed,
    });
    void onSubmit(payload, {
      images: images.map((entry) => entry.file),
      video: video?.file ?? null,
    });
  };

  const errorVisible = (key: string): boolean => {
    if (key === "evidence") return true;
    if (key === "reason") return touched.reason;
    if (key === "items") return touched.items;
    if (key === "replacements") return touched.replacements;
    if (key === "shippingAddress") return touched.shippingAddress;
    if (key === "amount") return touched.amount;
    if (
      key === "bankName" ||
      key === "bankAccountNumber" ||
      key === "bankAccountHolder"
    ) {
      return touched.bank;
    }
    if (key === "confirmed") return touched.confirmed;
    return true;
  };
  const errorText = (key: string) =>
    errorVisible(key) ? validation.errors[key] : undefined;

  return (
    <div className="space-y-5 rounded-lg border border-tenant-foreground/10 bg-tenant-background p-3 sm:p-4">
      <div className="space-y-2">
        <h4 className="text-sm font-semibold text-tenant-foreground">
          Đổi trả / Hoàn tiền
        </h4>
        <fieldset className="space-y-2">
          <legend className="sr-only">Chọn hình thức xử lý</legend>
          {AFTER_SALES_TYPES.filter((option) =>
            eligibleTypes.includes(option.value),
          ).map((option) => {
            const inputId = `${idPrefix}-type-${option.value}`;
            return (
              <label
                key={option.value}
                htmlFor={inputId}
                className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                  type === option.value
                    ? "border-tenant-primary bg-tenant-primary/10 font-semibold text-tenant-foreground"
                    : "border-tenant-foreground/10 bg-tenant-surface text-tenant-foreground"
                }`}
              >
                <input
                  id={inputId}
                  type="radio"
                  name={`${idPrefix}-type`}
                  value={option.value}
                  checked={type === option.value}
                  onChange={() => handleTypeChange(option.value)}
                  disabled={submitting}
                  className="accent-tenant-primary"
                />
                {option.label}
              </label>
            );
          })}
        </fieldset>
      </div>

      <div className="space-y-2">
        <label
          htmlFor={`${idPrefix}-reason`}
          className="block text-sm font-medium text-tenant-foreground"
        >
          Lý do
        </label>
        <select
          id={`${idPrefix}-reason`}
          value={reasonCode}
          onChange={(event) => {
            setReasonCode(event.target.value);
            touch("reason");
          }}
          disabled={submitting}
          className={inputClass}
        >
          <option value="">Chọn lý do</option>
          {reasonOptions.map((option) => (
            <option key={option.code} value={option.code}>
              {option.label}
            </option>
          ))}
        </select>
        {reasonCode === "other" ? (
          <div className="space-y-1">
            <label
              htmlFor={`${idPrefix}-reason-other`}
              className="block text-xs font-medium text-tenant-foreground/80"
            >
              Nhập lý do khác
            </label>
            <textarea
              id={`${idPrefix}-reason-other`}
              value={reasonNote}
              onChange={(event) => {
                setReasonNote(event.target.value);
                touch("reason");
              }}
              rows={2}
              disabled={submitting}
              className={inputClass}
            />
          </div>
        ) : null}
        {errorText("reason") ? (
          <p role="alert" className="text-xs text-red-700">
            {errorText("reason")}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <h5 className="text-sm font-medium text-tenant-foreground">
          Chọn sản phẩm và số lượng
        </h5>
        {items.length === 0 ? (
          <p className="text-sm text-tenant-foreground/70">
            Đơn hàng không còn sản phẩm đủ điều kiện xử lý.
          </p>
        ) : (
          <ul className="space-y-3">
            {items.map((item) => {
              const key = String(item.order_item_id);
              const entry = selection[key] ?? { selected: false, quantity: 0 };
              const max = Math.max(1, Number(item.available_quantity ?? 1));
              const purchased = Math.max(
                Number(item.purchased_quantity ?? 0),
                max,
              );
              const lineValue = lineValueForQuantity(item, entry.quantity);
              const name = itemDisplayLabel(item);
              return (
                <li
                  key={key}
                  className="min-w-0 space-y-2 rounded-lg border border-tenant-foreground/10 bg-tenant-surface p-3"
                >
                  <div className="flex min-w-0 items-start gap-2">
                    <input
                      id={`${idPrefix}-item-${key}`}
                      type="checkbox"
                      checked={entry.selected}
                      onChange={(event) =>
                        toggleItem(item, event.target.checked)
                      }
                      disabled={submitting}
                      className="mt-1 accent-tenant-primary"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <label
                        htmlFor={`${idPrefix}-item-${key}`}
                        className="block break-words text-sm font-medium text-tenant-foreground"
                      >
                        {name}
                      </label>
                      <p className="text-xs text-tenant-foreground/70">
                        Đã mua {purchased} · Có thể xử lý {max}
                      </p>
                    </div>
                    <div className="shrink-0 text-right text-sm font-semibold tabular-nums text-tenant-foreground">
                      {entry.selected
                        ? formatMoney(lineValue)
                        : formatMoney(0)}
                    </div>
                  </div>
                  {entry.selected ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-tenant-foreground/80">
                          SL yêu cầu
                        </span>
                        <div className="inline-flex max-w-full items-center gap-1.5">
                          <button
                            type="button"
                            aria-label={`Giảm số lượng ${name}`}
                            onClick={() =>
                              setItemQuantity(item, entry.quantity - 1)
                            }
                            disabled={submitting || entry.quantity <= 1}
                            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-tenant-foreground/10 bg-tenant-surface text-tenant-foreground transition hover:bg-tenant-background disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Minus aria-hidden="true" className="h-4 w-4" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={max}
                            step={1}
                            aria-label={`Số lượng xử lý ${name}`}
                            value={entry.quantity}
                            onChange={(event) => {
                              const value = Number(event.target.value);
                              if (!Number.isFinite(value)) return;
                              setItemQuantity(item, value);
                            }}
                            disabled={submitting}
                            className="h-11 w-16 min-w-0 rounded-lg border border-tenant-foreground/10 bg-tenant-surface px-2 text-center text-sm tabular-nums text-tenant-foreground focus:outline-none focus:ring-2 focus:ring-tenant-primary"
                          />
                          <button
                            type="button"
                            aria-label={`Tăng số lượng ${name}`}
                            onClick={() =>
                              setItemQuantity(item, entry.quantity + 1)
                            }
                            disabled={submitting || entry.quantity >= max}
                            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-tenant-foreground/10 bg-tenant-surface text-tenant-foreground transition hover:bg-tenant-background disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Plus aria-hidden="true" className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      {type === "exchange" ? (
                        <ExchangeVariantSelect
                          item={item}
                          value={replacements[key] ?? ""}
                          onChange={(variantId) => {
                            setReplacements((current) => ({
                              ...current,
                              [key]: variantId,
                            }));
                            touch("replacements");
                          }}
                          disabled={submitting}
                          idPrefix={idPrefix}
                        />
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        <p className="text-sm font-semibold tabular-nums text-tenant-foreground">
          Tổng giá trị sản phẩm đã chọn: {formatMoney(selectedValueDong)}
        </p>
        {errorText("items") ? (
          <p role="alert" className="text-xs text-red-700">
            {errorText("items")}
          </p>
        ) : null}
        {errorText("replacements") ? (
          <p role="alert" className="text-xs text-red-700">
            {errorText("replacements")}
          </p>
        ) : null}
      </div>

      {type === "exchange" ? (
        <div className="space-y-2">
          <label
            htmlFor={`${idPrefix}-shipping-address`}
            className="block text-sm font-medium text-tenant-foreground"
          >
            Địa chỉ nhận hàng
          </label>
          {addresses.length === 0 ? (
            <p className="text-sm text-tenant-foreground/70">
              Bạn chưa có địa chỉ nhận hàng trong sổ địa chỉ.
            </p>
          ) : (
            <select
              id={`${idPrefix}-shipping-address`}
              value={shippingAddressId}
              onChange={(event) => {
                setShippingAddressId(event.target.value);
                touch("shippingAddress");
              }}
              disabled={submitting}
              className={inputClass}
            >
              <option value="">Chọn địa chỉ</option>
              {addresses.map((address) => (
                <option key={String(address.id)} value={String(address.id)}>
                  {[
                    address.name,
                    address.phone,
                    [address.street, address.ward, address.city]
                      .filter(Boolean)
                      .join(", "),
                  ]
                    .filter((part) => part && String(part).trim() !== "")
                    .join(" – ")}
                </option>
              ))}
            </select>
          )}
          {errorText("shippingAddress") ? (
            <p role="alert" className="text-xs text-red-700">
              {errorText("shippingAddress")}
            </p>
          ) : null}
        </div>
      ) : null}

      {showRefundSection ? (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-tenant-foreground">
            Số tiền yêu cầu hoàn
          </legend>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-tenant-foreground/10 bg-tenant-surface px-3 py-2 text-sm text-tenant-foreground">
            <input
              type="radio"
              name={`${idPrefix}-refund-mode`}
              value="computed"
              checked={amountMode === "computed"}
              onChange={() => {
                setAmountMode("computed");
                touch("amount");
              }}
              disabled={submitting}
              className="accent-tenant-primary"
            />
            Theo giá trị sản phẩm đã chọn
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-tenant-foreground/10 bg-tenant-surface px-3 py-2 text-sm text-tenant-foreground">
            <input
              type="radio"
              name={`${idPrefix}-refund-mode`}
              value="custom"
              checked={amountMode === "custom"}
              onChange={() => {
                setAmountMode("custom");
                touch("amount");
              }}
              disabled={submitting}
              className="accent-tenant-primary"
            />
            Tự nhập số tiền
          </label>
          {amountMode === "computed" ? (
            <p
              className={`rounded-lg border border-tenant-foreground/10 bg-tenant-surface px-3 py-2 text-sm font-semibold tabular-nums text-tenant-foreground`}
              aria-live="polite"
            >
              {formatMoney(selectedValueDong)}
            </p>
          ) : (
            <div className="space-y-1">
              <label
                htmlFor={`${idPrefix}-custom-amount`}
                className="block text-xs font-medium text-tenant-foreground/80"
              >
                Số tiền hoàn (VND)
              </label>
              <input
                id={`${idPrefix}-custom-amount`}
                type="text"
                inputMode="numeric"
                value={customAmount}
                onChange={(event) => {
                  setCustomAmount(event.target.value);
                  touch("amount");
                }}
                disabled={submitting}
                className={inputClass}
              />
            </div>
          )}
          <p className="text-xs text-tenant-foreground/70">
            Số tiền hoàn tối đa: {formatMoney(refundMaxDong)}
          </p>
          {errorText("amount") ? (
            <p role="alert" className="text-xs text-red-700">
              {errorText("amount")}
            </p>
          ) : null}
        </fieldset>
      ) : null}

      <div className="space-y-2">
        <h5 className="text-sm font-medium text-tenant-foreground">
          Hình ảnh và video minh chứng
        </h5>
        <div className="flex flex-wrap gap-2">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(event) => {
              handleImageSelect(event.target.files);
              event.target.value = "";
            }}
          />
          <input
            ref={videoInputRef}
            type="file"
            accept="video/*"
            className="sr-only"
            onChange={(event) => {
              handleVideoSelect(event.target.files);
              event.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            disabled={submitting || images.length >= EVIDENCE_LIMITS.maxImages}
            className={secondaryButtonClass}
          >
            <ImagePlus aria-hidden="true" className="h-4 w-4" />
            Thêm ảnh ({images.length}/{EVIDENCE_LIMITS.maxImages})
          </button>
          <button
            type="button"
            onClick={() => videoInputRef.current?.click()}
            disabled={submitting || video !== null}
            className={secondaryButtonClass}
          >
            <Video aria-hidden="true" className="h-4 w-4" />
            Thêm video
          </button>
        </div>
        <p className="text-xs text-tenant-foreground/70">
          Tối đa {EVIDENCE_LIMITS.maxImages} ảnh (mỗi ảnh{" "}
          {formatFileSize(EVIDENCE_LIMITS.maxImageBytes)}) và{" "}
          {EVIDENCE_LIMITS.maxVideos} video (
          {formatFileSize(EVIDENCE_LIMITS.maxVideoBytes)}).
        </p>
        {images.length > 0 || video ? (
          <ul className="flex flex-wrap gap-2">
            {images.map((image, index) => (
              <li
                key={`${image.file.name}-${index}`}
                className="relative h-20 w-20 overflow-hidden rounded-lg border border-tenant-foreground/10 bg-tenant-surface"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.url}
                  alt={`Ảnh minh chứng ${index + 1}`}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  aria-label={`Xóa ảnh minh chứng ${index + 1}`}
                  onClick={() => removeImage(index)}
                  disabled={submitting}
                  className="absolute right-1 top-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white"
                >
                  <X aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
            {video ? (
              <li className="relative h-20 w-32 overflow-hidden rounded-lg border border-tenant-foreground/10 bg-tenant-surface">
                <video src={video.url} className="h-full w-full object-cover" />
                <button
                  type="button"
                  aria-label="Xóa video minh chứng"
                  onClick={removeVideo}
                  disabled={submitting}
                  className="absolute right-1 top-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white"
                >
                  <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              </li>
            ) : null}
          </ul>
        ) : null}
        {errorText("evidence") ? (
          <p role="alert" className="text-xs text-red-700">
            {errorText("evidence")}
          </p>
        ) : null}
      </div>

      {showRefundSection ? (
        <div className="space-y-2">
          <h5 className="text-sm font-medium text-tenant-foreground">
            Tài khoản nhận tiền
          </h5>
          <p className="text-xs text-tenant-foreground/70">Có thể để trống cả ba trường. Khi khoản hoàn cần xử lý, cửa hàng sẽ gửi liên kết bảo mật để bạn cung cấp thông tin qua email đã dùng đặt hàng. Không gửi thông tin ngân hàng qua email.</p>
          <div className="space-y-1">
            <label
              htmlFor={`${idPrefix}-bank`}
              className="block text-xs font-medium text-tenant-foreground/80"
            >
              Ngân hàng
            </label>
            <select
              id={`${idPrefix}-bank`}
              value={bankName}
              onChange={(event) => {
                setBankName(event.target.value);
                touch("bank");
              }}
              disabled={submitting}
              className={inputClass}
            >
              <option value="">Chọn ngân hàng</option>
              {banks.map((bank) => (
                <option key={bank.name} value={bank.name}>
                  {bank.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label
              htmlFor={`${idPrefix}-bank-account`}
              className="block text-xs font-medium text-tenant-foreground/80"
            >
              Số tài khoản
            </label>
            <input
              id={`${idPrefix}-bank-account`}
              type="text"
              inputMode="numeric"
              value={bankAccountNumber}
              onChange={(event) => {
                setBankAccountNumber(event.target.value);
                touch("bank");
              }}
              disabled={submitting}
              className={inputClass}
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor={`${idPrefix}-bank-holder`}
              className="block text-xs font-medium text-tenant-foreground/80"
            >
              Tên chủ tài khoản
            </label>
            <input
              id={`${idPrefix}-bank-holder`}
              type="text"
              value={bankAccountHolder}
              onChange={(event) => {
                setBankAccountHolder(event.target.value);
                touch("bank");
              }}
              disabled={submitting}
              className={inputClass}
            />
          </div>
          {errorText("bankName") ? (
            <p role="alert" className="text-xs text-red-700">
              {errorText("bankName")}
            </p>
          ) : null}
          {errorText("bankAccountNumber") ? (
            <p role="alert" className="text-xs text-red-700">
              {errorText("bankAccountNumber")}
            </p>
          ) : null}
          {errorText("bankAccountHolder") ? (
            <p role="alert" className="text-xs text-red-700">
              {errorText("bankAccountHolder")}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-2">
        <label className="flex items-start gap-2 text-sm text-tenant-foreground">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(event) => {
              setConfirmed(event.target.checked);
              touch("confirmed");
            }}
            disabled={submitting}
            className="mt-1 accent-tenant-primary"
          />
          <span>
            {showRefundSection
              ? "Tôi xác nhận các thông tin, hình ảnh, video và thông tin tài khoản nhận tiền đã cung cấp là chính xác. Tôi chịu trách nhiệm về tính chính xác của các thông tin này."
              : "Tôi xác nhận các thông tin, hình ảnh, video đã cung cấp là chính xác. Tôi chịu trách nhiệm về tính chính xác của các thông tin này."}
          </span>
        </label>
        {errorText("confirmed") ? (
          <p role="alert" className="text-xs text-red-700">
            {errorText("confirmed")}
          </p>
        ) : null}
      </div>

      {serverError ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {serverError}
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className={secondaryButtonClass}
        >
          <X aria-hidden="true" className="h-4 w-4" />
          Hủy
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting || !validation.valid}
          className={primaryButtonClass}
        >
          {submitting ? (
            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
          ) : validation.valid ? (
            <Send aria-hidden="true" className="h-4 w-4" />
          ) : (
            <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
          )}
          {submitting ? "Đang gửi..." : "Gửi yêu cầu"}
        </button>
      </div>
    </div>
  );
}
