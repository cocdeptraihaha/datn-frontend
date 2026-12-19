import { Loader2 } from "lucide-react";

export function CheckoutLoading() {
  return (
    <div className="sf-canvas min-h-screen flex items-center justify-center">
      <Loader2 className="w-10 h-10 text-tenant-foreground animate-spin" />
    </div>
  );
}
