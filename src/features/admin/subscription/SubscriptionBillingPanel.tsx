"use client";

import MerchantBillingPlanSection from "./MerchantBillingPlanSection";
import MerchantInvoiceCreateSection from "./MerchantInvoiceCreateSection";
import MerchantInvoiceDetailSection from "./MerchantInvoiceDetailSection";
import MerchantInvoiceListSection from "./MerchantInvoiceListSection";
import useMerchantBilling from "./useMerchantBilling";

export default function SubscriptionBillingPanel({
  tenantId,
  tenantName,
  canCreateInvoice,
}: {
  tenantId: string;
  tenantName: string | null;
  canCreateInvoice: boolean;
}) {
  const billing = useMerchantBilling(tenantId);

  return (
    <div className="space-y-6">
      <MerchantBillingPlanSection
        tenantId={tenantId}
        tenantName={tenantName}
        isRefreshing={billing.isRefreshing}
        onRefreshAll={() => void billing.refreshAll()}
        subscriptionPending={billing.subscriptionPending}
        subscriptionError={billing.subscriptionError}
        onRetrySubscription={() => void billing.refetchSubscription()}
        currentStatus={billing.currentStatus}
        currentSubscription={billing.currentSubscription}
        currentPlan={billing.currentPlan}
      />

      <MerchantInvoiceCreateSection
        canCreateInvoice={canCreateInvoice}
        plansPending={billing.plansPending}
        plansError={billing.plansError}
        onRetryPlans={() => void billing.refetchPlans()}
        plans={billing.plans}
        selectedPlanId={billing.selectedPlanId}
        onPlanChange={(planId) => {
          billing.setSelectedPlanId(planId);
          billing.setCreateError(null);
        }}
        createError={billing.createError}
        creating={billing.creating}
        onSubmit={() => void billing.submitInvoice()}
      />

      {billing.selectedInvoiceId !== null ? (
        <MerchantInvoiceDetailSection
          tenantId={tenantId}
          tenantName={tenantName}
          detailPending={billing.detailPending}
          detailError={billing.detailError}
          detailErrorMessage={billing.detailErrorMessage}
          detailFetching={billing.detailFetching}
          detail={billing.detail}
          paymentInstructions={billing.paymentInstructions}
          reconciliation={billing.reconciliation}
          onRefetchDetail={() => void billing.refetchDetail()}
          onCloseDetail={() => billing.setSelectedInvoiceId(null)}
        />
      ) : null}

      <MerchantInvoiceListSection
        tenantId={tenantId}
        tenantName={tenantName}
        invoicesPending={billing.invoicesPending}
        invoicesError={billing.invoicesError}
        invoicesErrorMessage={billing.invoicesErrorMessage}
        invoicesFetching={billing.invoicesFetching}
        invoices={billing.invoices}
        pageInfo={billing.pageInfo}
        statusFilter={billing.statusFilter}
        onStatusChange={(value) => {
          billing.setStatusFilter(value);
          billing.setPage(1);
        }}
        page={billing.page}
        onPageChange={billing.setPage}
        onRefetchInvoices={() => void billing.refetchInvoices()}
        onSelectInvoice={billing.setSelectedInvoiceId}
      />
    </div>
  );
}
