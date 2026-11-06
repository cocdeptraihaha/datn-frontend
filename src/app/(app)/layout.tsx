import { Toaster } from "sonner";

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="app-layout">
      {children}
      <Toaster richColors position="top-right" />
    </div>
  );
}