import { NextRequest, NextResponse } from 'next/server';
import { audit, clientId, limits, suspended } from './lib/policy';
import { isTokenId, VERIFIED_COOKIE } from './lib/sessions';
import { allowed, get } from './lib/store';
import { messages } from './lib/errors';

export async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname.replace(/\/+$/, '') || '/';
  const api = path.startsWith('/api/');
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const dev = process.env.NODE_ENV === 'development';
  const csp = [
    "default-src 'self'",
    "script-src 'self' 'nonce-" + nonce + "' 'strict-dynamic'" + (dev ? " 'unsafe-eval'" : ''),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data: https://avatars.githubusercontent.com https://github.com",
    "connect-src 'self'" + (dev ? ' ws:' : ''),
    'frame-src https://challenges.cloudflare.com',
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'report-uri /api/csp',
  ].join('; ');
  const headers = new Headers(req.headers);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', csp);
  async function deny(code: 400 | 403 | 429 | 503, challenge = false) {
    const error = messages[code][1];
    const opts = {
      status: code,
      headers: { 'Cache-Control': 'private, no-store', ...(code === 429 ? { 'Retry-After': '60' } : {}) },
    };
    if (api) return NextResponse.json({ error, challenge }, opts);
    // Keep the original HTTP status for document requests, including during outages.
    const { errorDocument } = await import('./lib/errorDocument');
    return new NextResponse(errorDocument(code, challenge), {
      ...opts,
      headers: {
        ...opts.headers,
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
      },
    });
  }
  if (
    req.url.length > 4500 ||
    [...req.nextUrl.searchParams].some(
      ([key, val]) => key.length > 64 || val.length > 2048 || req.nextUrl.searchParams.getAll(key).length > 1,
    )
  )
    return deny(400);
  const rule = limits(path);
  if (rule) {
    const [group, max, service] = rule;
    if (service && suspended(service)) return deny(503);
    const id = clientId(req);
    try {
      if (!(await allowed(group + ':' + id, max)) || !(await allowed('global:' + group, max * 30))) {
        audit('rate-limit');
        return deny(429);
      }
      if (
        process.env.TURNSTILE_SECRET_KEY &&
        process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY &&
        ['probe', 'repo', 'pr', '/api/auth/github'].includes(group) &&
        !(await allowed('soft:' + group + ':' + id, Math.ceil(max * 0.7)))
      ) {
        const ticket = req.cookies.get(VERIFIED_COOKIE)?.value;
        if (!isTokenId(ticket) || (await get('verified:' + ticket)) !== id) {
          audit('challenge');
          if (!api || path === '/api/auth/github') return NextResponse.redirect(new URL('/verify', req.url));
          return deny(403, true);
        }
      }
    } catch {
      audit('unavailable');
      return deny(503);
    }
  }
  const res = NextResponse.next({ request: { headers } });
  const publicSvg = path.startsWith('/api/badge/') || path === '/api/og';
  if (!publicSvg) res.headers.set('Cache-Control', 'private, no-store');
  res.headers.set('Cross-Origin-Resource-Policy', publicSvg ? 'cross-origin' : 'same-origin');
  res.headers.set(
    process.env.CSP_REPORT_ONLY === '1' && !api
      ? 'Content-Security-Policy-Report-Only'
      : 'Content-Security-Policy',
    api ? "default-src 'none'; frame-ancestors 'none'; sandbox" : csp,
  );
  return res;
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg).*)'] };
