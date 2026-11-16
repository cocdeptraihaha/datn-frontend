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

const rootDomain = () => process.env.NEXT_PUBLIC_ROOT_DOMAIN || 'localhost';
const platformDomain = () =>
  process.env.NEXT_PUBLIC_PLATFORM_DOMAIN || `platform.${rootDomain()}`;

export default function middleware(req: NextRequest) {
  const url = req.nextUrl;
  const hostHeader = (req.headers.get('host') || '').toLowerCase();
  const [hostname, port] = hostHeader.split(':');
  const root = rootDomain();
  const platform = platformDomain();

  const originFor = (host: string) =>
    `${url.protocol}//${host}${port ? `:${port}` : ''}`;

  const path = `${url.pathname}${
    url.searchParams.toString() ? `?${url.searchParams.toString()}` : ''
  }`;

  const isRootHost =
    hostname === root || hostname === '127.0.0.1' || hostname === `www.${root}`;
  const isPlatformHost = hostname === platform;
  const isTenantHost =
    !isRootHost && !isPlatformHost && hostname.endsWith(`.${root}`);

  if (isPlatformHost) {
    if (url.pathname.startsWith('/superadmin') || url.pathname === '/auth/login') {
      return NextResponse.next();
    }

    if (url.pathname.startsWith('/admin') || url.pathname.startsWith('/auth')) {
      return NextResponse.redirect(new URL(path, originFor(root)));
    }

    return NextResponse.redirect(new URL('/superadmin', originFor(platform)));
  }

  if (isRootHost) {
    if (url.pathname.startsWith('/superadmin')) {
      return NextResponse.redirect(new URL(path, originFor(platform)));
    }

    return NextResponse.next();
  }

  if (isTenantHost) {
    if (url.pathname.startsWith('/superadmin')) {
      return NextResponse.redirect(new URL(path, originFor(platform)));
    }

    if (url.pathname.startsWith('/admin') || url.pathname.startsWith('/auth')) {
      return NextResponse.redirect(new URL(path, originFor(root)));
    }

    // Storefront subdomain -> /[store]/... (the dynamic segment receives the hostname).
    // Avoid a trailing slash on the tenant root; Next would answer /store/ with a
    // 308 to /store, which then rewrites again.
    const destination = url.pathname === '/'
      ? `/${hostname}${url.search}`
      : `/${hostname}${path}`;

    return NextResponse.rewrite(new URL(destination, req.url));
  }

  return NextResponse.next();
}
