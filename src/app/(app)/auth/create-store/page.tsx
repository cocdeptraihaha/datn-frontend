"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Store,
} from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapData, unwrapMeta } from "@/lib/apiEnvelope";
import { queryKeys } from "@/lib/queries";
import { useAccessToken } from "@/lib/useAccessToken";
import { writeRememberedTenant } from "@/lib/useStoreStatus";
import {
  getStoreDomainSuffix,
  getStoreUrlPreview,
  resolveStoreUrl,
} from "@/lib/store-url";
import {
  AuthShell,
  AuthCard,
  AuthHeading,
  AuthField,
  inputClass,
} from "@/components/auth/auth-ui";
import {
  CREATE_STORE_FIELD_MAP,
  createStoreSchema,
  mapLaravelErrors,
  readApiError,
  type CreateStoreFormValues,
} from "@/lib/auth-storefront-schema";
import ThemeKitPreview from "@/page-builder/theme-kit-preview";
import { themeKeyLabels, themeKeys } from "@/page-builder/theme";
import {
  buildThemeKitHome,
  getThemeKit,
  themeKits,
  type StoreThemeKitId,
} from "@/page-builder/theme-kits";
import {
  fetchSitePage,
  publishSitePage,
  saveSitePageDraft,
} from "@/page-builder/services/site-pages";

const slugifyStoreName = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

type WizardStep = 0 | 1 | 2 | 3;
type ThemeSetupStatus = "idle" | "saving" | "publishing" | "done" | "error";

type CreatedStore = {
  tenantId: string | null;
  storeName: string;
  slug: string;
  storeUrl: string;
  themeKitId: StoreThemeKitId;
};

const STEPS = [
  { id: "info", label: "Thông tin" },
  { id: "theme", label: "Giao diện" },
  { id: "review", label: "Xem lại" },
  { id: "success", label: "Hoàn tất" },
] as const;

const primaryButtonClass =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-ml-ink px-5 text-sm font-medium text-white transition-colors duration-150 hover:bg-ml-charcoal active:bg-ml-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint focus-visible:ring-offset-2 focus-visible:ring-offset-ml-canvas disabled:cursor-not-allowed disabled:bg-ml-hairline disabled:text-ml-muted sm:min-h-10 sm:w-auto";

const secondaryButtonClass =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-ml-hairline bg-transparent px-5 text-sm font-medium text-ml-ink transition-colors duration-150 hover:bg-ml-surface active:bg-ml-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint focus-visible:ring-offset-2 focus-visible:ring-offset-ml-canvas disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-10 sm:w-auto";

const actionPrimaryClass =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-ml-ink px-5 text-sm font-medium text-white transition-colors duration-150 hover:bg-ml-charcoal active:bg-ml-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint focus-visible:ring-offset-2 focus-visible:ring-offset-ml-canvas";

const actionSecondaryClass =
  "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-ml-hairline bg-transparent px-5 text-sm font-medium text-ml-ink transition-colors duration-150 hover:bg-ml-surface active:bg-ml-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint focus-visible:ring-offset-2 focus-visible:ring-offset-ml-canvas disabled:cursor-not-allowed disabled:opacity-50";

const canonicalize = (value: unknown): string => {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalize).join(",")}]`;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalize(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
};

const sameDraft = (first: unknown, second: unknown): boolean =>
  canonicalize(first) === canonicalize(second);

function WizardSteps({ step }: { step: WizardStep }) {
  return (
    <div>
      <ol aria-label="Tiến trình tạo cửa hàng" className="flex items-center gap-1.5">
        {STEPS.map((item, index) => {
          const complete = index < step;
          const current = index === step;
          return (
            <li
              key={item.id}
              aria-current={current ? "step" : undefined}
              className="flex min-w-0 flex-1 items-center gap-1.5"
            >
              <span
                aria-hidden="true"
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                  complete || current
                    ? "bg-ml-ink text-white"
                    : "bg-ml-surface text-ml-slate"
                }`}
              >
                {complete ? <Check className="h-3.5 w-3.5" /> : index + 1}
              </span>
              <span
                className={`hidden min-w-0 truncate text-[11px] font-medium sm:inline sm:text-xs ${
                  current ? "text-ml-ink" : "text-ml-slate"
                }`}
              >
                {item.label}
                <span className="sr-only">
                  {complete ? " (đã hoàn tất)" : current ? " (hiện tại)" : ""}
                </span>
              </span>
              {index < STEPS.length - 1 ? (
                <span
                  aria-hidden="true"
                  className={`ml-auto h-px min-w-2 flex-1 ${complete ? "bg-ml-ink" : "bg-ml-hairline"}`}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
      <p className="mt-2 text-xs font-medium text-ml-slate sm:hidden">
        Bước {step + 1}/{STEPS.length} · {STEPS[step].label}
      </p>
    </div>
  );
}

export default function CreateStorePage() {
  const router = useRouter();
  const token = useAccessToken();
  const queryClient = useQueryClient();

  const [step, setStep] = useState<WizardStep>(0);
  const [selectedKitId, setSelectedKitId] = useState<StoreThemeKitId>("minimal");
  const [creating, setCreating] = useState(false);
  const creatingRef = useRef(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdStore, setCreatedStore] = useState<CreatedStore | null>(null);
  const createdStoreRef = useRef<CreatedStore | null>(null);
  const [themeStatus, setThemeStatus] = useState<ThemeSetupStatus>("idle");
  const [themeError, setThemeError] = useState<string | null>(null);
  const themeSetupRef = useRef(false);

  const {
    register,
    handleSubmit,
    setValue,
    control,
    setError,
    setFocus,
    trigger,
    formState: { errors },
  } = useForm<CreateStoreFormValues>({
    resolver: zodResolver(createStoreSchema),
    defaultValues: { store_name: "", domain: "" },
    mode: "onTouched",
  });

  const storeNameValue = useWatch({ control, name: "store_name" }) ?? "";
  const domainValue = useWatch({ control, name: "domain" }) ?? "";

  const subscriptionQuery = useQuery({
    queryKey: queryKeys.subscriptionState,
    queryFn: async () =>
      unwrapData<{ can_create_store?: boolean }>((await api.get("/subscription")).data),
    enabled: Boolean(token),
  });
  const checking = !token || subscriptionQuery.isLoading;

  useEffect(() => {
    if (token) return;
    const storedToken =
      typeof window !== "undefined" ? window.localStorage.getItem("access_token") : null;
    if (storedToken) return;
    toast.error("Vui lòng đăng nhập trước");
    router.replace("/auth/login");
  }, [token, router]);

  useEffect(() => {
    if (subscriptionQuery.data?.can_create_store === false) {
      toast.info("Vui lòng chọn gói cước trước khi tạo cửa hàng.");
      router.replace("/subscription");
    }
  }, [subscriptionQuery.data, router]);

  useEffect(() => {
    if (!subscriptionQuery.isError) return;
    const status = (subscriptionQuery.error as { response?: { status?: number } }).response?.status;
    if (status !== 401) return;
    localStorage.removeItem("access_token");
    toast.error("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
    router.replace("/auth/login");
  }, [subscriptionQuery.isError, subscriptionQuery.error, router]);

  const runThemeSetup = useCallback(async (created: CreatedStore) => {
    if (!created.tenantId) {
      setThemeStatus("error");
      setThemeError(
        "Cửa hàng đã được tạo nhưng không xác định được mã cửa hàng. Vui lòng mở trang quản trị để tiếp tục.",
      );
      return;
    }
    if (themeSetupRef.current) {
      return;
    }
    const kit = getThemeKit(created.themeKitId);
    if (!kit) {
      return;
    }

    themeSetupRef.current = true;
    setThemeError(null);
    setThemeStatus("saving");
    const options = { tenantId: created.tenantId };

    try {
      const home = await fetchSitePage("home", options);
      const draftTitle = (
        home.draft_data as unknown as { root?: { props?: { title?: unknown } } }
      )?.root?.props?.title;
      const title =
        (typeof home.title === "string" && home.title.trim()) ||
        (typeof draftTitle === "string" && draftTitle.trim()) ||
        "Trang chủ";
      const target = buildThemeKitHome(kit, { storeName: created.storeName, title });

      if (sameDraft(home.draft_data, target)) {
        if (home.has_unpublished_changes === false && home.published_version != null) {
          setThemeStatus("done");
          return;
        }
        setThemeStatus("publishing");
        await publishSitePage("home", home.draft_version, options);
        setThemeStatus("done");
        return;
      }

      const saved = await saveSitePageDraft(
        "home",
        target,
        home.draft_version,
        title,
        options,
      );
      setThemeStatus("publishing");
      await publishSitePage("home", saved.draft_version, options);
      setThemeStatus("done");
    } catch (error) {
      console.error("[create-store] theme setup failed", error);
      setThemeStatus("error");
      setThemeError(
        "Cửa hàng đã được tạo nhưng chưa thiết lập xong giao diện trang chủ. Bạn có thể thử lại mà không cần tạo lại cửa hàng.",
      );
    } finally {
      themeSetupRef.current = false;
    }
  }, []);

  const submitCreate = async (values: CreateStoreFormValues) => {
    if (!token || creatingRef.current) {
      return;
    }
    if (createdStoreRef.current) {
      void runThemeSetup(createdStoreRef.current);
      return;
    }

    creatingRef.current = true;
    setCreating(true);
    setSubmitError(null);

    try {
      const response = await api.post("/auth/stores", {
        store_id: values.domain,
        domain: values.domain,
        store_name: values.store_name.trim(),
      });
      const tenant = unwrapData<{ id?: string }>(response.data);
      const meta = unwrapMeta(response.data);
      const tenantId = typeof tenant?.id === "string" && tenant.id ? tenant.id : null;
      const serverStoreUrl = typeof meta.store_url === "string" ? meta.store_url : undefined;
      const storeUrl = resolveStoreUrl(values.domain, serverStoreUrl);
      const created: CreatedStore = {
        tenantId,
        storeName: values.store_name.trim(),
        slug: values.domain,
        storeUrl,
        themeKitId: selectedKitId,
      };

      createdStoreRef.current = created;
      setCreatedStore(created);
      if (tenantId) {
        writeRememberedTenant(tenantId);
      }
      setStep(3);
      toast.success("Cửa hàng đã được tạo thành công!");

      if (!tenantId) {
        setThemeStatus("error");
        setThemeError(
          "Cửa hàng đã được tạo nhưng không xác định được mã cửa hàng. Vui lòng mở trang quản trị để tiếp tục.",
        );
        return;
      }

      void runThemeSetup(created);
    } catch (error: unknown) {
      const info = readApiError(error);
      if (info.status === 402) {
        toast.error("Vui lòng chọn gói cước trước khi tạo cửa hàng.");
        router.replace("/subscription");
        return;
      }

      const mapped = mapLaravelErrors(info.errors, CREATE_STORE_FIELD_MAP);
      mapped.fields.forEach((field) => {
        setError(field.path as keyof CreateStoreFormValues, {
          type: "server",
          message: field.message,
        });
      });
      if (mapped.fields.length > 0) {
        setStep(0);
        const firstPath = mapped.fields[0].path as keyof CreateStoreFormValues;
        window.setTimeout(() => setFocus(firstPath), 0);
        toast.error(
          mapped.fields[0].path === "domain"
            ? "Tên miền này đã có người sử dụng. Vui lòng chọn tên khác."
            : mapped.fields[0].message,
        );
        return;
      }

      const message = info.message || mapped.unmapped[0] || "Đã có lỗi xảy ra khi tạo cửa hàng.";
      setSubmitError(message);
      toast.error(message);
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  };

  const onReviewSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void handleSubmit(
      (values) => submitCreate(values),
      () => setStep(0),
    )(event);
  };

  const goToThemeStep = async () => {
    const valid = await trigger(["store_name", "domain"]);
    if (valid) {
      setSubmitError(null);
      setStep(1);
    }
  };

  const handleRetryTheme = () => {
    if (createdStore) {
      void runThemeSetup(createdStore);
    }
  };

  const goToAdmin = () => {
    if (createdStore?.tenantId) {
      writeRememberedTenant(createdStore.tenantId);
    }
    queryClient.clear();
    router.push("/admin");
  };

  const { onChange: onStoreNameChange, ...storeNameField } = register("store_name");
  const { onChange: onDomainChange, ...domainField } = register("domain");

  const domainSuffix = getStoreDomainSuffix();
  const previewSlug = domainValue.trim() || "ten-cua-hang";
  const fullPreviewUrl = getStoreUrlPreview(domainValue);
  const selectedKit = getThemeKit(selectedKitId) ?? themeKits[0];
  const previewStoreName = storeNameValue.trim() || "Cửa hàng của bạn";
  const doneKit = createdStore
    ? (getThemeKit(createdStore.themeKitId) ?? selectedKit)
    : selectedKit;
  const themeBusy =
    themeStatus === "idle" || themeStatus === "saving" || themeStatus === "publishing";
  const themeDone = themeStatus === "done";

  if (checking) {
    return (
      <AuthShell>
        <AuthCard>
          <div className="flex flex-col items-center gap-4 py-16 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-ml-ink" />
            <p className="text-sm text-ml-slate">Đang kiểm tra gói cước của bạn…</p>
          </div>
        </AuthCard>
      </AuthShell>
    );
  }

  if (!token) return null;

  return (
    <AuthShell wide>
      <div className="mx-auto w-full max-w-[920px]">
        <AuthCard>
          <WizardSteps step={step} />

          <div className="mt-5">
            {step === 0 ? (
              <>
                <AuthHeading
                  title="Thiết lập cửa hàng của bạn"
                  subtitle="Chỉ cần vài giây để đưa sản phẩm của bạn lên internet."
                />
                <form
                  className="mt-6 space-y-4"
                  noValidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    void goToThemeStep();
                  }}
                >
                  <div>
                    <AuthField
                      id="store_name"
                      label="Tên cửa hàng"
                      type="text"
                      autoComplete="organization"
                      required
                      placeholder="Ví dụ: Giày Nam Cao Cấp"
                      aria-invalid={errors.store_name ? true : undefined}
                      aria-describedby={errors.store_name ? "store-name-error" : undefined}
                      {...storeNameField}
                      onChange={(event) => {
                        void onStoreNameChange(event);
                        setValue("domain", slugifyStoreName(event.target.value), {
                          shouldValidate: false,
                        });
                      }}
                    />
                    {errors.store_name ? (
                      <p
                        id="store-name-error"
                        role="alert"
                        className="mt-1.5 text-xs font-medium text-rose-600"
                      >
                        {errors.store_name.message}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="domain"
                      className="mb-1.5 block text-sm font-medium text-ml-ink"
                    >
                      Địa chỉ trang web (Tên miền phụ)
                    </label>
                    <div className="flex items-stretch">
                      <input
                        id="domain"
                        type="text"
                        required
                        placeholder="giay-nam-cao-cap"
                        aria-invalid={errors.domain ? true : undefined}
                        aria-describedby={errors.domain ? "domain-error" : "domain-hint"}
                        className={`${inputClass} rounded-r-none focus:relative focus:z-10`}
                        {...domainField}
                        onChange={(event) => {
                          event.target.value = event.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9-]/g, "");
                          void onDomainChange(event);
                        }}
                      />
                      <span className="inline-flex min-h-11 items-center rounded-r-lg border border-l-0 border-ml-hairline bg-ml-surface px-3.5 text-sm text-ml-steel sm:min-h-10">
                        {domainSuffix}
                      </span>
                    </div>
                    {errors.domain ? (
                      <p
                        id="domain-error"
                        role="alert"
                        className="mt-1.5 text-xs font-medium text-rose-600"
                      >
                        {errors.domain.message}
                      </p>
                    ) : (
                      <p
                        id="domain-hint"
                        className="mt-1.5 text-[13px] leading-[1.4] text-ml-stone"
                      >
                        Tên miền phụ chỉ bao gồm chữ thường, số và dấu gạch ngang.
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-ml-hairline bg-ml-surface-soft px-4 py-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-ml-steel">
                      {domainValue.trim() ? "Địa chỉ cửa hàng" : "Ví dụ địa chỉ cửa hàng"}
                    </p>
                    <p className="mt-1 break-all font-mono text-[13px] text-ml-ink">
                      {fullPreviewUrl}
                    </p>
                    <p className="mt-1 text-xs leading-[1.5] text-ml-slate">
                      {previewSlug}.{domainSuffix.replace(/^\./, "")} · Bạn có thể đổi tên miền phụ
                      trước khi tạo.
                    </p>
                  </div>

                  <div className="flex justify-end pt-1">
                    <button type="submit" className={primaryButtonClass}>
                      Tiếp tục: Chọn giao diện
                      <ArrowRight className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                </form>
              </>
            ) : null}

            {step === 1 ? (
              <>
                <AuthHeading
                  title="Chọn giao diện ban đầu"
                  subtitle="Bạn có thể đổi lại bất cứ lúc nào trong trình chỉnh sửa trang chủ."
                />
                <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
                  <div className="min-w-0 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold text-ml-ink">Bộ giao diện</h2>
                      <span className="text-xs text-ml-slate">Chọn 1 trong 3</span>
                    </div>
                    <div
                      role="radiogroup"
                      aria-label="Chọn bộ giao diện"
                      className="space-y-3"
                    >
                      {themeKits.map((kit) => {
                        const active = selectedKitId === kit.id;
                        return (
                          <div key={kit.id} className="relative">
                            <input
                              id={`theme-kit-${kit.id}`}
                              type="radio"
                              name="theme-kit"
                              value={kit.id}
                              checked={active}
                              disabled={creating}
                              onChange={() => setSelectedKitId(kit.id)}
                              className="peer sr-only"
                            />
                            <label
                              htmlFor={`theme-kit-${kit.id}`}
                              className={`flex cursor-pointer flex-col gap-2 rounded-2xl border p-4 transition-colors peer-checked:border-ml-ink peer-checked:bg-ml-surface peer-checked:ring-2 peer-checked:ring-ml-ink peer-focus-visible:ring-2 peer-focus-visible:ring-ml-mint peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-ml-canvas ${
                                active
                                  ? "border-ml-ink bg-ml-surface"
                                  : "border-ml-hairline bg-ml-canvas hover:border-ml-ink/40"
                              }`}
                            >
                              <span className="flex items-start justify-between gap-3">
                                <span className="min-w-0">
                                  <span className="block break-words text-base font-semibold text-ml-ink">
                                    {kit.name}
                                  </span>
                                  <span className="mt-0.5 block text-xs text-ml-steel">
                                    {kit.tagline}
                                  </span>
                                </span>
                                {active ? (
                                  <Check
                                    className="mt-0.5 h-4 w-4 shrink-0 text-ml-ink"
                                    aria-hidden
                                  />
                                ) : null}
                              </span>
                              <span className="block text-[13px] leading-[1.5] text-ml-slate">
                                {kit.description}
                              </span>
                              <span className="flex items-center gap-1.5" aria-hidden="true">
                                {themeKeys.map((key) => (
                                  <span
                                    key={key}
                                    title={themeKeyLabels[key]}
                                    className="h-4 w-4 rounded-full border border-ml-hairline"
                                    style={{ backgroundColor: kit.palette[key] }}
                                  />
                                ))}
                              </span>
                            </label>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="min-w-0 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-semibold text-ml-ink">
                        Xem trước · {selectedKit.name}
                      </h2>
                      <span className="truncate rounded-full bg-ml-surface px-2.5 py-1 text-[11px] text-ml-slate">
                        {domainSuffix}
                      </span>
                    </div>
                    <ThemeKitPreview
                      kit={selectedKit}
                      storeName={previewStoreName}
                      storeUrl={fullPreviewUrl}
                    />
                    <p className="text-[13px] leading-[1.5] text-ml-slate">
                      Ảnh xem trước mô phỏng bố cục và bảng màu. Sản phẩm, danh mục trên trang thật
                      lấy từ dữ liệu cửa hàng sau khi xuất bản.
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(0)}
                    disabled={creating}
                    className={secondaryButtonClass}
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden />
                    Quay lại thông tin
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    disabled={creating}
                    className={primaryButtonClass}
                  >
                    Tiếp tục: Xem lại
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              </>
            ) : null}

            {step === 2 ? (
              <>
                <AuthHeading
                  title="Xem lại thông tin cửa hàng"
                  subtitle="Kiểm tra tên, địa chỉ và giao diện trước khi tạo cửa hàng."
                />
                <form className="mt-6 space-y-4" noValidate onSubmit={onReviewSubmit}>
                  <section
                    aria-label="Thông tin cửa hàng"
                    className="rounded-2xl border border-ml-hairline p-4 sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-sm font-semibold text-ml-ink">Thông tin cửa hàng</h2>
                      <button
                        type="button"
                        onClick={() => setStep(0)}
                        disabled={creating}
                        className="rounded-md text-xs font-medium text-ml-ink underline decoration-ml-hairline underline-offset-4 hover:decoration-ml-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint focus-visible:ring-offset-2 disabled:opacity-50"
                      >
                        Sửa
                      </button>
                    </div>
                    <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                      <div className="min-w-0">
                        <dt className="text-xs text-ml-slate">Tên cửa hàng</dt>
                        <dd className="mt-0.5 break-words font-medium text-ml-ink">
                          {storeNameValue.trim()}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-xs text-ml-slate">Địa chỉ cửa hàng</dt>
                        <dd className="mt-0.5 break-all font-mono text-[13px] text-ml-ink">
                          {fullPreviewUrl}
                        </dd>
                      </div>
                    </dl>
                  </section>

                  <section
                    aria-label="Giao diện cửa hàng"
                    className="rounded-2xl border border-ml-hairline p-4 sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-sm font-semibold text-ml-ink">Giao diện ban đầu</h2>
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        disabled={creating}
                        className="rounded-md text-xs font-medium text-ml-ink underline decoration-ml-hairline underline-offset-4 hover:decoration-ml-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint focus-visible:ring-offset-2 disabled:opacity-50"
                      >
                        Đổi giao diện
                      </button>
                    </div>
                    <div className="mt-3 grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                      <div className="min-w-0 space-y-2">
                        <p className="text-sm font-semibold text-ml-ink">{selectedKit.name}</p>
                        <p className="text-[13px] leading-[1.5] text-ml-slate">
                          {selectedKit.description}
                        </p>
                        <ul className="grid grid-cols-1 gap-1.5 text-[11px] text-ml-slate">
                          {themeKeys.map((key) => (
                            <li key={key} className="flex items-center gap-2">
                              <span
                                className="h-3.5 w-3.5 shrink-0 rounded-full border border-ml-hairline"
                                style={{ backgroundColor: selectedKit.palette[key] }}
                              />
                              <span className="min-w-0 break-words">
                                {themeKeyLabels[key]}: {selectedKit.palette[key].toUpperCase()}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <ThemeKitPreview
                        kit={selectedKit}
                        storeName={previewStoreName}
                        storeUrl={fullPreviewUrl}
                      />
                    </div>
                  </section>

                  <div className="rounded-xl border border-ml-hairline bg-ml-surface-soft px-4 py-3 text-[13px] leading-[1.5] text-ml-slate">
                    Sau khi tạo, trang chủ sẽ được lưu và xuất bản với giao diện{" "}
                    <strong className="font-medium text-ml-ink">{selectedKit.name}</strong>. Bạn có
                    thể chỉnh sửa lại nội dung và bảng màu trong trình chỉnh sửa trang chủ.
                  </div>

                  {submitError ? (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                    >
                      {submitError}
                    </div>
                  ) : null}

                  <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-between">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      disabled={creating}
                      className={secondaryButtonClass}
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden />
                      Quay lại giao diện
                    </button>
                    <button
                      type="submit"
                      disabled={creating}
                      aria-busy={creating || undefined}
                      className={primaryButtonClass}
                    >
                      {creating ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                          Đang tạo cửa hàng...
                        </>
                      ) : (
                        <>
                          Tạo cửa hàng ngay
                          <ArrowRight className="h-4 w-4" aria-hidden />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </>
            ) : null}

            {step === 3 && createdStore ? (
              <>
                <AuthHeading
                  title={themeDone ? "Cửa hàng của bạn đã sẵn sàng!" : "Cửa hàng đã được tạo"}
                  subtitle={
                    themeDone
                      ? "Giao diện ban đầu đã được áp dụng và xuất bản cho trang chủ."
                      : "Bạn có thể theo dõi tiến độ thiết lập giao diện bên dưới."
                  }
                />

                <div className="mt-6 space-y-4">
                  <div className="rounded-2xl border border-ml-hairline bg-ml-surface-soft p-4 sm:p-5">
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ml-ink text-ml-mint">
                        <Store className="h-5 w-5" aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <p className="break-words text-base font-semibold text-ml-ink">
                          {createdStore.storeName}
                        </p>
                        <a
                          href={createdStore.storeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-0.5 block break-all text-[13px] text-ml-slate underline decoration-ml-hairline underline-offset-4 transition-colors hover:text-ml-ink"
                        >
                          {createdStore.storeUrl.replace(/^https?:\/\//, "")}
                        </a>
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-dashed border-ml-hairline pt-3 text-xs text-ml-slate">
                      <span>Giao diện: {doneKit.name}</span>
                      <span aria-hidden="true">·</span>
                      <span className="flex items-center gap-1.5" aria-hidden="true">
                        {themeKeys.map((key) => (
                          <span
                            key={key}
                            className="h-3.5 w-3.5 rounded-full border border-ml-hairline"
                            style={{ backgroundColor: doneKit.palette[key] }}
                          />
                        ))}
                      </span>
                    </div>
                  </div>

                  {themeBusy ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className="flex items-center gap-2 rounded-xl border border-ml-hairline bg-ml-canvas px-4 py-3 text-sm text-ml-slate"
                    >
                      <Loader2
                        className="h-4 w-4 shrink-0 animate-spin text-ml-ink"
                        aria-hidden
                      />
                      {themeStatus === "publishing"
                        ? "Đang xuất bản trang chủ..."
                        : "Đang lưu giao diện ban đầu cho trang chủ..."}
                    </div>
                  ) : null}

                  {themeDone ? (
                    <div className="flex items-start gap-2 rounded-xl border border-ml-hairline bg-ml-canvas px-4 py-3 text-sm text-ml-ink">
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-ml-mint-deep"
                        aria-hidden
                      />
                      <span>
                        Đã áp dụng giao diện <strong>{doneKit.name}</strong> và xuất bản trang chủ.
                        Bạn có thể đổi giao diện bất cứ lúc nào trong trình chỉnh sửa trang chủ.
                      </span>
                    </div>
                  ) : null}

                  {themeStatus === "error" ? (
                    <div
                      role="alert"
                      className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                    >
                      <span className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                        <span>{themeError ?? "Không hoàn tất được giao diện trang chủ."}</span>
                      </span>
                      {createdStore.tenantId ? (
                        <button
                          type="button"
                          onClick={handleRetryTheme}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-rose-200 bg-white px-4 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 sm:min-h-10"
                        >
                          <Loader2
                            className={`h-3.5 w-3.5 ${themeBusy ? "animate-spin" : "hidden"}`}
                            aria-hidden
                          />
                          Thử lại thiết lập giao diện
                        </button>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="grid gap-3 pt-1 sm:grid-cols-2">
                    <a
                      href={createdStore.storeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-disabled={themeBusy || undefined}
                      onClick={(event) => {
                        if (themeBusy) {
                          event.preventDefault();
                        }
                      }}
                      className={`${actionPrimaryClass} ${
                        themeBusy ? "pointer-events-none opacity-60" : ""
                      }`}
                    >
                      Mở cửa hàng
                      <ExternalLink className="h-4 w-4" aria-hidden />
                    </a>
                    <button
                      type="button"
                      onClick={goToAdmin}
                      disabled={themeBusy}
                      className={actionSecondaryClass}
                    >
                      Vào trang quản trị
                      <ArrowRight className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                </div>
              </>
            ) : null}
          </div>
        </AuthCard>
        <p className="mt-4 text-center text-xs leading-[1.5] text-ml-steel">
          Bạn có thể chỉnh sửa giao diện, sản phẩm và nội dung trong trang quản trị sau khi tạo
          cửa hàng.
        </p>
      </div>
    </AuthShell>
  );
}
