"use client";

import MerchantBillingPlanSection from "./MerchantBillingPlanSection";
import MerchantInvoiceListSection from "./MerchantInvoiceListSection";
import useMerchantBilling from "./useMerchantBilling";
import MerchantEntitlementSummary from "./MerchantEntitlementSummary";
import { useMerchantEntitlements } from "./useMerchantEntitlements";

export default function SubscriptionBillingPanel({
  tenantId,
  tenantName,
  canRenewInvoice,
}: {
  tenantId: string;
  tenantName: string | null;
  canRenewInvoice: boolean;
}) {
  const billing = useMerchantBilling(tenantId);
  const entitlements = useMerchantEntitlements();

  return (
    <div className="space-y-6">
      <MerchantBillingPlanSection
        tenantId={tenantId}
        tenantName={tenantName}
        isRefreshing={billing.isRefreshing || entitlements.isFetching}
        onRefreshAll={() => void Promise.all([billing.refreshAll(), entitlements.refresh()])}
        subscriptionPending={billing.subscriptionPending}
        subscriptionError={billing.subscriptionError}
        onRetrySubscription={() => void billing.refetchSubscription()}
        currentStatus={billing.currentStatus}
        currentSubscription={billing.currentSubscription}
        currentPlan={billing.currentPlan}
        canRenewInvoice={canRenewInvoice}
        renewPending={billing.renewPending}
        renewError={billing.renewError}
        onRenew={() => void billing.renewInvoice()}
        renewalRemindersEnabled={billing.renewalRemindersEnabled}
        canManageRenewalReminders={billing.canManageRenewalReminders}
        renewalReminder={billing.renewalReminder}
        renewalReminderPending={billing.renewalReminderPending}
        renewalReminderError={billing.renewalReminderError}
        onUpdateRenewalReminders={billing.updateRenewalReminders}
      />


      <MerchantEntitlementSummary read={entitlements} />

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
        onPageChange={billing.setPage}
        onRefetchInvoices={() => void billing.refetchInvoices()}
      />
    </div>
  );
}
