"use client";

import TicketDetailView from "@/features/superadmin/support-tickets/detail/TicketDetailView";

export default function SuperAdminTicketDetailPage({
  params,
}: {
  params: Promise<{ ticketId: string }>;
}) {
  return <TicketDetailView params={params} />;
}
