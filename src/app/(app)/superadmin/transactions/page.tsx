import { redirect } from "next/navigation";
import { legacyTransactionsHref } from "@/lib/superadmin/billingLinks";

export default async function LegacySuperAdminTransactionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return redirect(legacyTransactionsHref(await searchParams));
}
