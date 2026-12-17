'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, ChevronDown, Loader2 } from 'lucide-react';
import { useAdminAccess } from '@/components/admin/AdminAccessProvider';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type StoreMenuProps = { roleLabel: string };

export default function AdminStoreMenu({ roleLabel }: StoreMenuProps) {
  const router = useRouter();
  const { stores, tenantId, tenantName, loading, switchingStoreId, switchStore } = useAdminAccess();
  const [open, setOpen] = useState(false);
  const name = tenantName || 'Merchant Admin';
  const isSwitching = switchingStoreId !== null;
  const hasStores = stores.length > 0;
  const disabled = !hasStores || loading;

  async function selectStore(id: string, current: boolean) {
    if (current || isSwitching || loading) return;
    if (await switchStore(id)) {
      setOpen(false);
      router.push('/admin');
    }
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Chọn cửa hàng"
          disabled={disabled}
          className="flex min-h-11 items-center gap-2 rounded-full bg-[var(--app-card)] px-1.5 py-1.5 text-left transition hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-canvas)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-[var(--app-card-foreground)] text-xs font-semibold text-[var(--app-card)]">
            {name.trim().charAt(0).toUpperCase() || 'M'}
          </span>
          <span className="hidden min-w-0 lg:block">
            <span className="block max-w-[140px] truncate text-sm font-semibold text-[var(--app-card-foreground)]">{name}</span>
            <span className="block truncate text-xs text-[var(--app-muted-foreground)]">{roleLabel}</span>
          </span>
          <ChevronDown className="hidden size-3.5 shrink-0 text-[var(--app-muted-foreground)] lg:block" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      {hasStores ? (
        <DropdownMenuContent align="end" className="max-h-[min(24rem,var(--radix-dropdown-menu-content-available-height))] w-64 max-w-[calc(100vw-1rem)] overflow-y-auto">
          <DropdownMenuLabel>Chọn cửa hàng</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {stores.map((store) => {
            const current = store.id === tenantId;
            const switching = switchingStoreId === store.id;
            return (
              <DropdownMenuItem
                key={store.id}
                disabled={current || isSwitching || loading}
                onSelect={(event) => {
                  event.preventDefault();
                  void selectStore(store.id, current);
                }}
                className="items-start gap-2"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-sm">{store.name}</span>
                    {current ? <><Check className="size-4 shrink-0 text-[var(--app-primary)]" aria-hidden="true" /><span className="sr-only">Đang quản lý</span></> : null}
                  </span>
                  {store.domain ? <span className="block truncate text-xs text-[var(--app-muted-foreground)]">{store.domain}</span> : null}
                </span>
                {switching ? <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" /> : null}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      ) : null}
    </DropdownMenu>
  );
}
