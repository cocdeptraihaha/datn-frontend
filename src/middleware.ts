import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export const config = {
  matcher: [
    /*
     * Match all paths except for:
     * 1. /api routes
     * 2. /_next (Next.js internals)
     * 3. /_static (inside /public)
     * 4. all root files inside /public (e.g. /favicon.ico)
     */
    '/((?!api/|_next/|_static/|_vercel|[\\w-]+\\.\\w+).*)',
  ],
};

export default function middleware(req: NextRequest) {
  const url = req.nextUrl;

  // Get hostname of request (e.g. demo.vercel.pub, demo.localhost:3000)
  const hostname = req.headers
    .get('host')!
    .replace('.localhost:3000', `.${process.env.NEXT_PUBLIC_ROOT_DOMAIN}`)
    .replace('localhost:3000', process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'localhost');

  const searchParams = req.nextUrl.searchParams.toString();
  const path = `${url.pathname}${
    searchParams.length > 0 ? `?${searchParams}` : ''
  }`;

  // App routes (auth/admin/superadmin) already live at their real URL paths.
  // Next 16 no longer resolves rewrites whose destination contains a route-group
  // folder (e.g. /(app)/admin), so let these requests through untouched.
  if (
    path.startsWith('/auth') ||
    path.startsWith('/admin') ||
    path.startsWith('/superadmin')
  ) {
    return NextResponse.next();
  }

  // Central domain -> marketing landing page at `/`
  if (
    hostname === 'localhost:3000' ||
    hostname === process.env.NEXT_PUBLIC_ROOT_DOMAIN ||
    hostname === `app.${process.env.NEXT_PUBLIC_ROOT_DOMAIN}`
  ) {
    return NextResponse.next();
  }

  // Storefront subdomain -> /[store]/... (the dynamic segment receives the hostname).
  // Avoid a trailing slash on the tenant root; Next would answer /store/ with a
  // 308 to /store, which then rewrites again.
  const destination = url.pathname === '/'
    ? `/${hostname}${url.search}`
    : `/${hostname}${path}`;

  return NextResponse.rewrite(new URL(destination, req.url));
}