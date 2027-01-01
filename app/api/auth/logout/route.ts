import { NextResponse } from 'next/server';
import { getSession, SESSION_COOKIE } from '@/lib/auth';
import { options as cookieOptions, revoke } from '@/lib/sessions';
import { sameOrigin, siteOrigin } from '@/lib/policy';
export async function POST(req: Request) {
  const origin = siteOrigin(req);
  if (!origin || !sameOrigin(req)) return Response.json({ error: 'Request denied.' }, { status: 403 });
  const session = await getSession();
  if (session) await revoke(session, session.id);
  const res = NextResponse.redirect(origin + '/', 303);
  res.cookies.set(SESSION_COOKIE, '', { ...cookieOptions, maxAge: 0 });
  return res;
}
