"use client";

import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function CustomersSearchBar({
  searchInput,
  onSearchInputChange,
  search,
  onSubmit,
  onClear,
}: {
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  search: string;
  onSubmit: (event: React.FormEvent) => void;
  onClear: () => void;
}) {
  return (
    <form
      onSubmit={onSubmit}
      className="admin-card flex flex-col justify-between gap-3 p-4 sm:flex-row"
    >
      <div className="relative w-full max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Tìm theo tên, SĐT, email..."
          className="pl-9"
          value={searchInput}
          onChange={(event) => onSearchInputChange(event.target.value)}
        />
      </div>
      <div className="flex items-center gap-2">
        {(search || searchInput) && (
          <Button type="button" variant="ghost" size="sm" onClick={onClear}>
            Xóa lọc
          </Button>
        )}
        <Button type="submit" variant="outline" size="sm">
          Tìm kiếm
        </Button>
      </div>
    </form>
  );
}
