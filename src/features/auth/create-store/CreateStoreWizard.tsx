"use client";

import { useRef, useState, type FormEvent } from "react";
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
import { useCreateStoreDraft } from "./useCreateStoreDraft";
import { useCreateStoreSubscription } from "./useCreateStoreSubscription";
import { useThemeSetup } from "./useThemeSetup";
import WizardSteps from "./WizardSteps";
import StoreInfoStep from "./StoreInfoStep";
import ThemeStep from "./ThemeStep";
import ReviewStep from "./ReviewStep";
import SuccessStep from "./SuccessStep";
import type { CreatedStore, WizardStep } from "./types";

export default function CreateStoreWizard() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { token, checking } = useCreateStoreSubscription();

  const [step, setStep] = useState<WizardStep>(0);
  const [selectedKitId, setSelectedKitId] = useState<StoreThemeKitId>("minimal");
  const [creating, setCreating] = useState(false);
  const creatingRef = useRef(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdStore, setCreatedStore] = useState<CreatedStore | null>(null);
  const createdStoreRef = useRef<CreatedStore | null>(null);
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
      const created = await createStoreRequest(values, selectedKitId);

      createdStoreRef.current = created;
      setCreatedStore(created);
      if (created.tenantId) {
        writeRememberedTenant(created.tenantId);
      }
      setStep(3);
      toast.success("Cửa hàng đã được tạo thành công!");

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

  const domainSuffix = getStoreDomainSuffix();
  const previewSlug = domainValue.trim() || "ten-cua-hang";
  const fullPreviewUrl = getStoreUrlPreview(domainValue);
  const selectedKit = getThemeKit(selectedKitId) ?? themeKits[0];
  const previewStoreName = storeNameValue.trim() || "Cửa hàng của bạn";
  const doneKit = createdStore
    ? (getThemeKit(createdStore.themeKitId) ?? selectedKit)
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
          <WizardSteps step={step} />

          <div className="mt-5">
            {step === 0 ? (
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

            {step === 1 ? (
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

            {step === 2 ? (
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

            {step === 3 && createdStore ? (
              <SuccessStep
                createdStore={createdStore}
                doneKit={doneKit}
                themeStatus={themeStatus}
                themeError={themeError}
                onRetryTheme={handleRetryTheme}
                onGoAdmin={goToAdmin}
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
