"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import SupportTicketsList, {
  SupportTicketsFallback,
} from "@/features/superadmin/support-tickets/SupportTicketsList";

function TicketsSearchParams() {
  const searchParams = useSearchParams();
  return <SupportTicketsList initialStatus={searchParams.get("status")?.trim() || ""} />;
}

export default function SuperAdminSupportTicketsPage() {
  return (
    <Suspense fallback={<SupportTicketsFallback />}>
      <TicketsSearchParams />
    </Suspense>
  );
}
