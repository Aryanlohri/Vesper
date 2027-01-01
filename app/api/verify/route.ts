import { sameOrigin, clientId, siteOrigin } from '@/lib/policy';
import { VERIFIED_COOKIE, randomId, options } from '@/lib/sessions';
import { put } from '@/lib/store';
import { NextResponse } from 'next/server';
export async function POST(req: Request) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  const origin = siteOrigin(req);
  const denied = () => NextResponse.json({ error: 'Verification failed.' }, { status: 403 });
  if (!secret || !origin || !sameOrigin(req) || Number(req.headers.get('content-length') || Infinity) > 4096)
    return denied();
  let response: FormDataEntryValue | null = null;
  try {
    response = (await req.formData()).get('cf-turnstile-response');
  } catch {
    return denied();
  }
  if (typeof response !== 'string' || !response.trim() || response.length > 2048) return denied();
  const result = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret, response }),
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(4500),
  })
    .then((r) => r.json())
    .catch(() => null);
  if (
    !result?.success ||
    result.hostname !== new URL(origin).hostname ||
    result.action !== 'vesper'
  )
    return denied();
  const ticket = randomId();
  await put('verified:' + ticket, clientId(req), 600);
  const res = NextResponse.redirect(origin + '/dashboard', 303);
  res.cookies.set(VERIFIED_COOKIE, ticket, { ...options, maxAge: 600 });
  return res;
}
