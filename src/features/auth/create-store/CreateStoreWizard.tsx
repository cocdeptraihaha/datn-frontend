"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { writeRememberedTenant } from "@/lib/useStoreStatus";
import {
  getStoreDomainSuffix,
  getStoreUrlPreview,
} from "@/lib/store-url";
import { AuthShell, AuthCard } from "@/components/auth/auth-ui";
import {
  CREATE_STORE_FIELD_MAP,
  mapLaravelErrors,
  readApiError,
  type CreateStoreFormValues,
} from "@/lib/auth-storefront-schema";
import {
  getThemeKit,
  themeKits,
  type StoreThemeKitId,
} from "@/page-builder/theme-kits";
import { createStoreRequest } from "./createStoreRequest";
import { resetOnboardingMerchantCache } from "./resetOnboardingMerchantCache";
import { useCreateStoreDraft } from "./useCreateStoreDraft";
import { useCreateStoreSubscription } from "./useCreateStoreSubscription";
import { useThemeSetup } from "./useThemeSetup";
import WizardSteps from "./WizardSteps";
import StoreInfoStep from "./StoreInfoStep";
import ThemeStep from "./ThemeStep";
import ReviewStep from "./ReviewStep";
import SuccessStep from "./SuccessStep";
import StorePlanStep from "./StorePlanStep";
import type { CreatedStore, WizardStep } from "./types";

const RESUME_STORAGE_KEY = "create_store_plan_resume";
const RESUME_QUERY_VALUE = "plan";

type ResumeStage = "theme" | "plan";

type ResumeSession = {
  owner: string;
  stage: ResumeStage;
  store: CreatedStore;
};

const ownerFingerprint = (token: string): string => {
  let hash = 5381;
  for (let index = 0; index < token.length; index += 1) {
    hash = ((hash << 5) + hash + token.charCodeAt(index)) >>> 0;
  }
  return hash.toString(36);
};

const parseResumeStore = (value: unknown): CreatedStore | null => {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (
    typeof record.tenantId !== "string" ||
    !record.tenantId ||
    typeof record.storeName !== "string" ||
    typeof record.slug !== "string" ||
    typeof record.storeUrl !== "string" ||
    typeof record.themeKitId !== "string" ||
    !getThemeKit(record.themeKitId as StoreThemeKitId)
  ) {
    return null;
  }
  return {
    tenantId: record.tenantId,
    storeName: record.storeName,
    slug: record.slug,
    storeUrl: record.storeUrl,
    themeKitId: record.themeKitId as StoreThemeKitId,
  };
};

const readResumeSession = (token: string): ResumeSession | null => {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(RESUME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      owner?: unknown;
      stage?: unknown;
      store?: unknown;
    };
    if (parsed.owner !== ownerFingerprint(token)) return null;
    const store = parseResumeStore(parsed.store);
    if (!store) return null;
    return {
      owner: parsed.owner as string,
      stage: parsed.stage === "plan" ? "plan" : "theme",
      store,
    };
  } catch {
    return null;
  }
};

const writeResumeSession = (token: string, store: CreatedStore, stage: ResumeStage) => {
  if (typeof window === "undefined" || !store.tenantId) return;
  try {
    const session: ResumeSession = {
      owner: ownerFingerprint(token),
      stage,
      store,
    };
    window.sessionStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify(session));
    const url = new URL(window.location.href);
    url.searchParams.set("resume", RESUME_QUERY_VALUE);
    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  } catch {
  }
};

const clearResumeSession = () => {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(RESUME_STORAGE_KEY);
    const url = new URL(window.location.href);
    if (url.searchParams.has("resume")) {
      url.searchParams.delete("resume");
      window.history.replaceState(
        window.history.state,
        "",
        `${url.pathname}${url.search}${url.hash}`,
      );
    }
  } catch {
  }
};

const hasResumeQuery = () => {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("resume") === RESUME_QUERY_VALUE;
};

export default function CreateStoreWizard() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { token, checking, ensureStoreAccess, pendingStore } = useCreateStoreSubscription();

  const [step, setStep] = useState<WizardStep>(0);
  const [selectedKitId, setSelectedKitId] = useState<StoreThemeKitId>("minimal");
  const [creating, setCreating] = useState(false);
  const creatingRef = useRef(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdStore, setCreatedStore] = useState<CreatedStore | null>(null);
  const createdStoreRef = useRef<CreatedStore | null>(null);
  const restoredThemeStartedRef = useRef(false);
  const { themeStatus, themeError, runThemeSetup } = useThemeSetup();

  const {
    errors,
    storeNameValue,
    domainValue,
    storeNameField,
    domainField,
    handleStoreNameChange,
    handleDomainChange,
    handleSubmit,
    setError,
    setFocus,
    trigger,
  } = useCreateStoreDraft();

  const restoredSession = useMemo(() => {
    if (checking || !token || !hasResumeQuery()) return null;
    return readResumeSession(token);
  }, [checking, token]);

  const pendingStoreResume = useMemo<CreatedStore | null>(() => pendingStore ? ({
    tenantId: pendingStore.id,
    storeName: pendingStore.name,
    slug: pendingStore.id,
    storeUrl: pendingStore.url,
    themeKitId: "minimal",
  }) : null, [pendingStore]);

  const activeStore = createdStore ?? restoredSession?.store ?? pendingStoreResume;

  let displayStep: WizardStep = step;
  if (step === 0 && restoredSession) {
    if (restoredSession.stage === "plan") {
      displayStep = 4;
    } else if (themeStatus === "done" && activeStore?.tenantId) {
      displayStep = 4;
    } else {
      displayStep = 3;
    }
  } else if (step === 0 && pendingStoreResume) {
    displayStep = 4;
  } else if (step === 3 && themeStatus === "done" && activeStore?.tenantId) {
    displayStep = 4;
  }

  useEffect(() => {
    if (!restoredSession?.store.tenantId) return;
    writeRememberedTenant(restoredSession.store.tenantId);
  }, [restoredSession]);

  useEffect(() => {
    if (checking || !token || !hasResumeQuery() || restoredSession) return;
    clearResumeSession();
  }, [checking, token, restoredSession]);

  useEffect(() => {
    if (restoredSession?.stage !== "theme" || !restoredSession.store) return;
    if (restoredThemeStartedRef.current) return;
    restoredThemeStartedRef.current = true;
    void runThemeSetup(restoredSession.store);
  }, [restoredSession, runThemeSetup]);

  useEffect(() => {
    if (displayStep !== 4 || !activeStore?.tenantId || !token) return;
    writeResumeSession(token, activeStore, "plan");
  }, [displayStep, activeStore, token]);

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
      const purchaseAfterCreation = await ensureStoreAccess();
      const created = await createStoreRequest(values, selectedKitId, purchaseAfterCreation);

      createdStoreRef.current = created;
      setCreatedStore(created);
      if (created.tenantId) {
        await resetOnboardingMerchantCache(queryClient);
        writeRememberedTenant(created.tenantId);
        writeResumeSession(token, created, "theme");
      }
      setStep(3);
      toast.success("Cửa hàng đã được tạo thành công!");

      void runThemeSetup(created);
    } catch (error: unknown) {
      const info = readApiError(error);
      if (info.status === 402) {
        // Refresh pending store state instead of looping on the old subscribed shop.
        void queryClient.invalidateQueries({ queryKey: ["subscription", "state"] });
        setStep(0);
        setSubmitError(info.message || "Vui lòng kiểm tra gói cước.");
        toast.error(info.message || "Vui lòng kiểm tra gói cước.");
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
    if (activeStore) {
      void runThemeSetup(activeStore);
    }
  };

  const goToPlan = () => {
    if (!activeStore?.tenantId) return;
    if (token) {
      writeResumeSession(token, activeStore, "plan");
    }
    setStep(4);
  };

  const finishToAdmin = async () => {
    await resetOnboardingMerchantCache(queryClient);
    if (activeStore?.tenantId) {
      writeRememberedTenant(activeStore.tenantId);
    }
    clearResumeSession();
    router.push("/admin");
  };

  const domainSuffix = getStoreDomainSuffix();
  const previewSlug = domainValue.trim() || "ten-cua-hang";
  const fullPreviewUrl = getStoreUrlPreview(domainValue);
  const selectedKit = getThemeKit(selectedKitId) ?? themeKits[0];
  const previewStoreName = storeNameValue.trim() || "Cửa hàng của bạn";
  const doneKit = activeStore
    ? (getThemeKit(activeStore.themeKitId) ?? selectedKit)
    : selectedKit;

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
          <WizardSteps step={displayStep} />

          <div className="mt-5">
            {displayStep === 0 ? (
              <StoreInfoStep
                errors={errors}
                storeNameField={storeNameField}
                domainField={domainField}
                domainValue={domainValue}
                domainSuffix={domainSuffix}
                fullPreviewUrl={fullPreviewUrl}
                previewSlug={previewSlug}
                onStoreNameChange={handleStoreNameChange}
                onDomainChange={handleDomainChange}
                onContinue={() => {
                  void goToThemeStep();
                }}
              />
            ) : null}

            {displayStep === 1 ? (
              <ThemeStep
                selectedKitId={selectedKitId}
                selectedKit={selectedKit}
                previewStoreName={previewStoreName}
                fullPreviewUrl={fullPreviewUrl}
                domainSuffix={domainSuffix}
                creating={creating}
                onSelectKit={setSelectedKitId}
                onBack={() => setStep(0)}
                onNext={() => setStep(2)}
              />
            ) : null}

            {displayStep === 2 ? (
              <ReviewStep
                storeNameValue={storeNameValue}
                fullPreviewUrl={fullPreviewUrl}
                selectedKit={selectedKit}
                previewStoreName={previewStoreName}
                submitError={submitError}
                creating={creating}
                onEditInfo={() => setStep(0)}
                onEditTheme={() => setStep(1)}
                onBackTheme={() => setStep(1)}
                onSubmit={onReviewSubmit}
              />
            ) : null}

            {displayStep === 3 && activeStore ? (
              <SuccessStep
                createdStore={activeStore}
                doneKit={doneKit}
                themeStatus={themeStatus}
                themeError={themeError}
                onRetryTheme={handleRetryTheme}
                onSkipTheme={activeStore.tenantId ? goToPlan : undefined}
                onGoAdmin={finishToAdmin}
              />
            ) : null}

            {displayStep === 4 && activeStore?.tenantId ? (
              <StorePlanStep
                tenantId={activeStore.tenantId}
                storeName={activeStore.storeName}
                onFinish={finishToAdmin}
              />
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
