"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Loader2 } from "lucide-react";
import { useProvincesQuery, useWardsQuery } from "@/lib/queries";
import { normalizeAdminName, type AddressValue, type Ward } from "@/lib/provinces";

interface AddressFieldsProps {
  value: AddressValue;
  onChange: (value: AddressValue) => void;
  idPrefix?: string;
  disabled?: boolean;
  required?: boolean;
  showStreet?: boolean;
  streetPlaceholder?: string;
  inputClassName?: string;
  labelClassName?: string;
  /** Opt-in storefront styling and portal target that inherits tenant tokens. */
  storefront?: boolean;
  /** Optional inline validation messages; omitted, the fields render as before. */
  errors?: {
    street?: string;
    province?: string;
    ward?: string;
  };
}

const defaultInput =
  "w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white";
const defaultLabel = "text-xs font-semibold text-gray-700";
const storefrontInput =
  "w-full rounded-xl border border-tenant-foreground/10 bg-tenant-background px-4 py-2.5 text-sm text-tenant-foreground outline-none placeholder:text-tenant-foreground/50 focus:border-tenant-primary focus:bg-tenant-surface focus:ring-2 focus:ring-tenant-primary/20 max-sm:min-h-12 max-sm:text-base";
const storefrontLabel = "text-xs font-semibold text-tenant-foreground max-sm:text-sm";
const storefrontOption = "bg-tenant-surface text-tenant-foreground";

const MAX_VISIBLE_WARDS = 100;
const MENU_MAX_HEIGHT = 256;

/**
 * Cascading address picker for the post-07/2025 two-level model:
 * Province/City -> Ward/Commune. The ward field is a single searchable combobox
 * (typing filters inside the dropdown). The dropdown is rendered in a portal so
 * `overflow-hidden` parents (modals, cards) never clip it.
 */
export default function AddressFields({
  value,
  onChange,
  idPrefix = "address",
  disabled = false,
  required = false,
  showStreet = true,
  streetPlaceholder = "Số nhà, tên đường",
  inputClassName,
  labelClassName,
  storefront = false,
  errors,
}: AddressFieldsProps) {
  const resolvedInputClassName = inputClassName ?? (storefront ? storefrontInput : defaultInput);
  const resolvedLabelClassName = labelClassName ?? (storefront ? storefrontLabel : defaultLabel);
  const errorClassName = storefront
    ? "rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-xs text-rose-700 max-sm:text-sm"
    : "text-xs text-rose-600";
  const retryClassName = storefront
    ? "rounded text-xs font-medium text-tenant-foreground underline underline-offset-2 hover:text-tenant-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:inline-flex max-sm:min-h-11 max-sm:items-center max-sm:text-sm"
    : "text-xs font-medium text-blue-600 hover:underline";
  const iconClassName = storefront ? "text-tenant-foreground/50" : "text-gray-400";
  const provincesQuery = useProvincesQuery();
  const wardsQuery = useWardsQuery(value.provinceCode);

  const [wardQuery, setWardQuery] = useState("");
  const [wardOpen, setWardOpen] = useState(false);
  const [activeWard, setActiveWard] = useState(0);
  const [menuStyle, setMenuStyle] = useState<{ top: number; left: number; width: number } | null>(
    null,
  );
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);

  const wardBoxRef = useRef<HTMLDivElement>(null);
  const wardInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);

  const provinces = useMemo(
    () => [...(provincesQuery.data ?? [])].sort((a, b) => a.name.localeCompare(b.name, "vi")),
    [provincesQuery.data],
  );

  // While the field is untouched it shows the selected name and lists every
  // ward; a different query narrows the list.
  const filterText = wardQuery === value.wardName ? "" : wardQuery;
  const wards = useMemo(() => {
    const list = wardsQuery.data ?? [];
    const query = normalizeAdminName(filterText);
    if (!query) return list;
    return list.filter((ward) => normalizeAdminName(ward.name).includes(query));
  }, [wardsQuery.data, filterText]);

  const visibleWards = wards.slice(0, MAX_VISIBLE_WARDS);
  const wardDisabled =
    disabled || !value.provinceCode || wardsQuery.isLoading || wardsQuery.isError;

  const positionMenu = () => {
    const rect = wardInputRef.current?.getBoundingClientRect();
    if (!rect) return;
    const openUp =
      window.innerHeight - rect.bottom < MENU_MAX_HEIGHT + 8 && rect.top > MENU_MAX_HEIGHT + 8;
    setMenuStyle({
      top: openUp ? rect.top - MENU_MAX_HEIGHT - 4 : rect.bottom + 4,
      left: rect.left,
      width: rect.width,
    });
  };

  const resolvePortalTarget = () => {
    if (typeof document === "undefined") return null;
    if (!storefront) return document.body;
    return wardBoxRef.current?.closest<HTMLElement>(".storefront-layout") ?? document.body;
  };

  const openMenu = () => {
    if (wardDisabled) return;
    setWardQuery(value.wardName);
    setWardOpen(true);
    setActiveWard(0);
    setPortalTarget(resolvePortalTarget());
    positionMenu();
  };

  const closeMenu = () => {
    setWardOpen(false);
    setWardQuery("");
    setMenuStyle(null);
    setPortalTarget(null);
  };

  useEffect(() => {
    if (!wardOpen) return;

    const closeOnOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (wardBoxRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setWardOpen(false);
      setWardQuery("");
      setMenuStyle(null);
      setPortalTarget(null);
    };
    const follow = () => {
      const rect = wardInputRef.current?.getBoundingClientRect();
      if (!rect) return;
      const openUp =
        window.innerHeight - rect.bottom < MENU_MAX_HEIGHT + 8 && rect.top > MENU_MAX_HEIGHT + 8;
      setMenuStyle({
        top: openUp ? rect.top - MENU_MAX_HEIGHT - 4 : rect.bottom + 4,
        left: rect.left,
        width: rect.width,
      });
    };

    document.addEventListener("mousedown", closeOnOutside);
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    return () => {
      document.removeEventListener("mousedown", closeOnOutside);
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
    };
  }, [wardOpen]);

  const handleProvinceChange = (raw: string) => {
    const code = raw ? Number(raw) : null;
    const province = provinces.find((item) => item.code === code) ?? null;
    closeMenu();
    onChange({
      ...value,
      provinceCode: province?.code ?? null,
      provinceName: province?.name ?? "",
      wardCode: null,
      wardName: "",
    });
  };

  const selectWard = (ward: Ward) => {
    onChange({ ...value, wardCode: ward.code, wardName: ward.name });
    setWardOpen(false);
    setWardQuery("");
    setMenuStyle(null);
    setPortalTarget(null);
  };

  const wardPlaceholder = !value.provinceCode
    ? "Chọn tỉnh/thành trước"
    : wardsQuery.isLoading
      ? "Đang tải..."
      : wardsQuery.isError
        ? "Không tải được phường/xã"
        : "Chọn hoặc tìm phường/xã...";

  const wardMenu =
    wardOpen && !wardDisabled && menuStyle && portalTarget
      ? createPortal(
          <ul
            ref={menuRef}
            id={`${idPrefix}-ward-list`}
            role="listbox"
            style={{
              position: "fixed",
              top: menuStyle.top,
              left: menuStyle.left,
              width: menuStyle.width,
              maxHeight: MENU_MAX_HEIGHT,
            }}
            className={
              storefront
                ? "z-[60] overflow-y-auto rounded-xl border border-tenant-foreground/10 bg-tenant-surface py-1 text-tenant-foreground shadow-xl"
                : "z-[60] overflow-y-auto rounded-xl border border-gray-200 bg-white py-1 shadow-xl"
            }
          >
            {visibleWards.length === 0 ? (
              <li
                className={
                  storefront
                    ? "px-4 py-3 text-sm text-tenant-foreground/60 max-sm:text-base"
                    : "px-4 py-3 text-sm text-gray-500"
                }
              >
                Không tìm thấy phường/xã phù hợp.
              </li>
            ) : (
              visibleWards.map((ward, index) => {
                const selected = ward.code === value.wardCode;
                const optionClassName = storefront
                  ? index === activeWard
                    ? "bg-tenant-primary text-tenant-primary-foreground"
                    : "text-tenant-foreground hover:bg-tenant-background"
                  : index === activeWard
                    ? "bg-blue-50 text-blue-700"
                    : "text-gray-700 hover:bg-gray-50";
                const optionMobileClassName = storefront
                  ? "max-sm:min-h-12 max-sm:text-base"
                  : "";
                return (
                  <li
                    key={ward.code}
                    id={`${idPrefix}-ward-option-${ward.code}`}
                    role="option"
                    aria-selected={selected}
                  >
                    <button
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => selectWard(ward)}
                      className={`block w-full px-4 py-2 text-left text-sm transition-colors ${optionClassName} ${
                        selected ? "font-semibold" : ""
                      } ${optionMobileClassName}`.trim()}
                    >
                      {ward.name}
                    </button>
                  </li>
                );
              })
            )}
            {wards.length > MAX_VISIBLE_WARDS ? (
              <li
                className={
                  storefront
                    ? "px-4 py-2 text-xs text-tenant-foreground/60 max-sm:text-sm"
                    : "px-4 py-2 text-xs text-gray-400"
                }
              >
                Nhập thêm để lọc trong {wards.length} phường/xã.
              </li>
            ) : null}
          </ul>,
          portalTarget,
        )
      : null;

  return (
    <div className="space-y-4">
      {showStreet ? (
        <div className="space-y-1.5">
          <label htmlFor={`${idPrefix}-street`} className={resolvedLabelClassName}>
            Địa chỉ chi tiết {required ? <span className="text-rose-500">*</span> : null}
          </label>
          <input
            id={`${idPrefix}-street`}
            type="text"
            required={required}
            disabled={disabled}
            value={value.street}
            onChange={(event) => onChange({ ...value, street: event.target.value })}
            placeholder={streetPlaceholder}
            aria-invalid={errors?.street ? true : undefined}
            aria-describedby={errors?.street ? `${idPrefix}-street-error` : undefined}
            className={`${resolvedInputClassName} ${
              errors?.street ? "!border-rose-400 focus:!border-rose-500" : ""
            }`.trim()}
          />
          {errors?.street ? (
            <p id={`${idPrefix}-street-error`} role="alert" className={errorClassName}>
              {errors.street}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor={`${idPrefix}-province`} className={resolvedLabelClassName}>
            Tỉnh / Thành phố {required ? <span className="text-rose-500">*</span> : null}
          </label>
          <select
            id={`${idPrefix}-province`}
            required={required}
            disabled={disabled || provincesQuery.isLoading || provincesQuery.isError}
            value={value.provinceCode ?? ""}
            onChange={(event) => handleProvinceChange(event.target.value)}
            aria-invalid={errors?.province ? true : undefined}
            aria-describedby={errors?.province ? `${idPrefix}-province-error` : undefined}
            className={`${resolvedInputClassName} ${
              errors?.province ? "!border-rose-400 focus:!border-rose-500" : ""
            }`.trim()}
          >
            <option value="" className={storefront ? storefrontOption : undefined}>
              {provincesQuery.isLoading
                ? "Đang tải..."
                : provincesQuery.isError
                  ? "Không tải được tỉnh/thành"
                  : "-- Chọn tỉnh/thành --"}
            </option>
            {provinces.map((province) => (
              <option
                key={province.code}
                value={province.code}
                className={storefront ? storefrontOption : undefined}
              >
                {province.name}
              </option>
            ))}
          </select>
          {errors?.province ? (
            <p id={`${idPrefix}-province-error`} role="alert" className={errorClassName}>
              {errors.province}
            </p>
          ) : null}
          {provincesQuery.isError ? (
            <button
              type="button"
              onClick={() => void provincesQuery.refetch()}
              className={retryClassName}
            >
              Thử lại
            </button>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <label htmlFor={`${idPrefix}-ward`} className={resolvedLabelClassName}>
            Phường / Xã {required ? <span className="text-rose-500">*</span> : null}
          </label>
          <div ref={wardBoxRef} className="relative">
            <input
              ref={wardInputRef}
              id={`${idPrefix}-ward`}
              type="text"
              role="combobox"
              aria-expanded={wardOpen}
              aria-controls={`${idPrefix}-ward-list`}
              aria-autocomplete="list"
              aria-activedescendant={
                wardOpen && visibleWards[activeWard]
                  ? `${idPrefix}-ward-option-${visibleWards[activeWard].code}`
                  : undefined
              }
              aria-invalid={errors?.ward ? true : undefined}
              aria-describedby={errors?.ward ? `${idPrefix}-ward-error` : undefined}
              autoComplete="off"
              required={required && !wardOpen}
              disabled={wardDisabled}
              value={wardOpen ? wardQuery : value.wardName}
              placeholder={wardPlaceholder}
              onChange={(event) => {
                setWardQuery(event.target.value);
                setWardOpen(true);
                setActiveWard(0);
                setPortalTarget(resolvePortalTarget());
                positionMenu();
              }}
              onFocus={(event) => {
                openMenu();
                event.currentTarget.select();
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  event.preventDefault();
                  if (!wardOpen) {
                    openMenu();
                    return;
                  }
                  setActiveWard((index) =>
                    event.key === "ArrowDown"
                      ? Math.min(index + 1, visibleWards.length - 1)
                      : Math.max(index - 1, 0),
                  );
                } else if (event.key === "Enter" && wardOpen) {
                  const ward = visibleWards[activeWard];
                  if (ward) {
                    event.preventDefault();
                    selectWard(ward);
                  }
                } else if (event.key === "Escape") {
                  closeMenu();
                }
              }}
              className={`${resolvedInputClassName} pr-9 ${
                errors?.ward ? "!border-rose-400 focus:!border-rose-500" : ""
              }`.trim()}
            />
            {wardsQuery.isLoading ? (
              <Loader2
                className={`pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin ${iconClassName}`}
              />
            ) : (
              <ChevronDown
                className={`pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 ${iconClassName}`}
              />
            )}
          </div>

          {errors?.ward ? (
            <p id={`${idPrefix}-ward-error`} role="alert" className={errorClassName}>
              {errors.ward}
            </p>
          ) : null}

          {wardsQuery.isError ? (
            <button
              type="button"
              onClick={() => void wardsQuery.refetch()}
              className={retryClassName}
            >
              Thử lại
            </button>
          ) : null}
        </div>
      </div>

      {wardMenu}

      <p
        className={
          storefront
            ? "text-[11px] text-tenant-foreground/60 max-sm:text-sm"
            : "text-[11px] text-gray-400"
        }
      >
        Đơn vị hành chính được cập nhật đến tháng 7/2025 (sau sáp nhập tỉnh/thành).
      </p>
    </div>
  );
}
