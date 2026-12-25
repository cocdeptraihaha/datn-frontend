import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  buildRootOrigin,
  checkShopHost,
  hostLikePathSegment,
  isReservedShopHost,
  isShopHostname,
  looksLikeHostPath,
  normalizeConfiguredDomain,
  normalizeHostname,
  splitHostHeader,
  standaloneNotFoundHtml,
  standaloneUnavailableHtml,
} from '@/lib/host-guard';

export const config = {
  matcher: [
    '/((?!api/|_next/|_static/|_vercel/|.*\\.(?:avif|css|eot|gif|ico|jpe?g|js|json|map|mjs|mp4|otf|pdf|png|svg|ttf|txt|webm|webmanifest|webp|woff2?|xml)$).*)',
  ],
};

const rootDomain = () =>
  normalizeConfiguredDomain(process.env.NEXT_PUBLIC_ROOT_DOMAIN, 'localhost');
const platformDomain = () =>
  normalizeConfiguredDomain(process.env.NEXT_PUBLIC_PLATFORM_DOMAIN, `platform.${rootDomain()}`);

const htmlResponse = (status: 404 | 503, html: string) =>
  new NextResponse(html, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'x-robots-tag': 'noindex',
    },
  });

const REWRITE_MARKER_HEADER = 'x-datn-storefront-rewrite';
const REWRITE_SECRET =
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const rewriteMarkerFor = (shopHost: string) => `${REWRITE_SECRET}:${shopHost}`;

export default async function middleware(req: NextRequest) {
  const url = req.nextUrl;
  const { hostname, port } = splitHostHeader(req.headers.get('host'));
  const root = rootDomain();
  const platform = platformDomain();

  const originFor = (host: string) =>
    `${url.protocol}//${host}${port ? `:${port}` : ''}`;
  const rootOrigin = buildRootOrigin(url.protocol, root, port);

  const path = `${url.pathname}${
    url.searchParams.toString() ? `?${url.searchParams.toString()}` : ''
  }`;

  const isRootHost =
    hostname === root || hostname === '127.0.0.1' || hostname === `www.${root}`;
  const isPlatformHost = hostname === platform;
  const isRootSubdomain = hostname.endsWith(`.${root}`);
  const isTenantHost =
    isRootSubdomain &&
    !isRootHost &&
    !isPlatformHost &&
    isShopHostname(hostname, root, platform);

  const markerPrefix = `${REWRITE_SECRET}:`;
  const marker = req.headers.get(REWRITE_MARKER_HEADER) ?? '';
  const markerShopHost = marker.startsWith(markerPrefix) ? marker.slice(markerPrefix.length) : '';
  const rewrittenPathHost = hostLikePathSegment(url.pathname);

  if (
    markerShopHost !== '' &&
    markerShopHost === rewrittenPathHost &&
    isShopHostname(markerShopHost, root, platform)
  ) {
    return NextResponse.next();
  }

  if (isPlatformHost) {
    if (url.pathname.startsWith('/superadmin') || url.pathname === '/auth/login' || url.pathname === '/privacy') {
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

    if (looksLikeHostPath(url.pathname)) {
      return htmlResponse(404, standaloneNotFoundHtml(rootOrigin));
    }

    return NextResponse.next();
  }

  if (isRootSubdomain && !isTenantHost) {
    if (isReservedShopHost(hostname, root) || normalizeHostname(hostname) === '') {
      return htmlResponse(404, standaloneNotFoundHtml(rootOrigin));
    }
  }

  if (isTenantHost) {
    const check = await checkShopHost(hostname);

    if (check === 'unknown') {
      return htmlResponse(404, standaloneNotFoundHtml(rootOrigin));
    }

    if (check === 'unavailable') {
      return htmlResponse(503, standaloneUnavailableHtml(rootOrigin));
    }

    if (url.pathname.startsWith('/superadmin')) {
      return NextResponse.redirect(new URL(path, originFor(platform)));
    }

    if (url.pathname.startsWith('/admin') || url.pathname.startsWith('/auth')) {
      return NextResponse.redirect(new URL(path, originFor(root)));
    }

    if (looksLikeHostPath(url.pathname)) {
      return htmlResponse(404, standaloneNotFoundHtml(rootOrigin));
    }

    const destination = url.pathname === '/'
      ? `/${hostname}${url.search}`
      : `/${hostname}${path}`;
    const rewriteHeaders = new Headers(req.headers);
    rewriteHeaders.set(REWRITE_MARKER_HEADER, rewriteMarkerFor(hostname));

    return NextResponse.rewrite(new URL(destination, req.url), {
      request: { headers: rewriteHeaders },
    });
  }

  if (looksLikeHostPath(url.pathname)) {
    return htmlResponse(404, standaloneNotFoundHtml(rootOrigin));
  }

  return NextResponse.next();
}
