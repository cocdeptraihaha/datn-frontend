import { Toaster } from "sonner";

/**
 * The app shell (admin, auth, superadmin) keeps following the OS colour
 * preference: `globals.css` only enables `dark:` utilities under a `.dark`
 * class, and this script adds that class before first paint on dark systems.
 * The storefront deliberately skips it so it always renders its bright theme.
 */
const SYSTEM_THEME_SCRIPT = `try{var m=window.matchMedia('(prefers-color-scheme: dark)');if(m.matches)document.documentElement.classList.add('dark');}catch(e){}`;

export default function AppLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="app-layout">
      <script dangerouslySetInnerHTML={{ __html: SYSTEM_THEME_SCRIPT }} />
      {children}
      <Toaster richColors position="top-right" />
    </div>
  );
}
