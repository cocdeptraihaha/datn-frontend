import Link from "next/link";
import { ArrowRight, ShoppingBag, Store, Zap } from "lucide-react";

export default function MarketingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="sticky top-0 z-50 w-full border-b bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/60">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-bold text-xl tracking-tight text-blue-600">
            <ShoppingBag className="h-6 w-6" />
            <span>StoreFront</span>
          </div>
          <nav className="flex items-center gap-4">
            <Link
              href="http://app.localhost:3000/auth/login"
              className="text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              Sign In
            </Link>
            <Link
              href="http://app.localhost:3000/auth/register"
              className="inline-flex h-9 items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
            >
              Create Store
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">
        <section className="w-full py-12 md:py-24 lg:py-32 xl:py-48">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col items-center space-y-4 text-center">
              <div className="space-y-2">
                <h1 className="text-3xl font-bold tracking-tighter sm:text-4xl md:text-5xl lg:text-6xl/none text-slate-900">
                  Build your dream store today
                </h1>
                <p className="mx-auto max-w-[700px] text-slate-500 md:text-xl/relaxed lg:text-base/relaxed xl:text-xl/relaxed">
                  Everything you need to sell online. Setup in minutes, scale to millions.
                  The platform built for modern commerce.
                </p>
              </div>
              <div className="space-x-4">
                <Link
                  href="http://app.localhost:3000/auth/register"
                  className="inline-flex h-11 items-center justify-center rounded-md bg-blue-600 px-8 py-2 text-sm font-medium text-white shadow transition-colors hover:bg-blue-700"
                >
                  Get Started
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="w-full py-12 md:py-24 lg:py-32 bg-white">
          <div className="container mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
              <div className="flex flex-col items-center space-y-4 text-center">
                <div className="p-4 bg-blue-100 rounded-full text-blue-600">
                  <Store className="h-6 w-6" />
                </div>
                <h2 className="text-xl font-bold text-slate-900">Multi-tenant</h2>
                <p className="text-slate-500">Each store gets its own subdomain and isolated environment.</p>
              </div>
              <div className="flex flex-col items-center space-y-4 text-center">
                <div className="p-4 bg-blue-100 rounded-full text-blue-600">
                  <Zap className="h-6 w-6" />
                </div>
                <h2 className="text-xl font-bold text-slate-900">Lightning Fast</h2>
                <p className="text-slate-500">Built on Next.js App Router for maximum performance.</p>
              </div>
              <div className="flex flex-col items-center space-y-4 text-center">
                <div className="p-4 bg-blue-100 rounded-full text-blue-600">
                  <ShoppingBag className="h-6 w-6" />
                </div>
                <h2 className="text-xl font-bold text-slate-900">Fully Featured</h2>
                <p className="text-slate-500">Inventory, orders, customers, and checkout out of the box.</p>
              </div>
            </div>
          </div>
        </section>
      </main>
      <footer className="w-full border-t py-6 bg-white">
        <div className="container mx-auto flex flex-col items-center justify-center gap-4 px-4 md:h-24 md:flex-row md:justify-between md:py-0">
          <div className="text-center text-sm leading-loose text-muted-foreground md:text-left">
            Built for thesis presentation.
          </div>
        </div>
      </footer>
    </div>
  );
}