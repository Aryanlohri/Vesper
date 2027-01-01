import { siteOrigin, audit } from '@/lib/policy';
import { get } from '@/lib/store';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  configured,
  createSession,
  isOAuthState,
  lifetime,
  options as cookieOptions,
  SESSION_COOKIE,
  STATE_COOKIE,
} from '@/lib/sessions';
import { OBSERVATORY } from '@/lib/observatory';

export const maxDuration = 15;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = siteOrigin(req);
  if (!origin || !configured()) return Response.json({ error: 'Sign-in unavailable.' }, { status: 503 });
  function fail(error: string) {
    audit('login-failed');
    const r = NextResponse.redirect(origin + '/login?error=' + error);
    r.cookies.set(STATE_COOKIE, '', { ...cookieOptions, maxAge: 0 });
    return r;
  }
  try {
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    const jar = await cookies();
    const expectedState = jar.get(STATE_COOKIE)?.value;

    if (!code || !isOAuthState(state) || !isOAuthState(expectedState) || state !== expectedState) {
      return fail('state');
    }

    const verifier = await get<string>('oauth:' + state, true);
    if (!verifier) return fail('state');
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      signal: AbortSignal.timeout(6000),
      redirect: 'error',
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID?.trim(),
        client_secret: process.env.GITHUB_CLIENT_SECRET?.trim(),
        code,
        code_verifier: verifier,
        redirect_uri: `${origin}/api/auth/callback`,
      }),
    });
    const tokenJson = (await tokenRes.json().catch(() => ({}))) as { access_token?: string };
    if (!tokenJson.access_token) {
      return fail('token');
    }

    const userRes = await fetch('https://api.github.com/user', {
      signal: AbortSignal.timeout(6000),
      redirect: 'error',
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': OBSERVATORY.userAgent,
      },
    });
    if (!userRes.ok) {
      return fail('profile');
    }
    const user = (await userRes.json()) as {
      id: number;
      login: string;
      name?: string | null;
      avatar_url: string;
    };

    let safeAvatar = '';
    try {
      const parsedAvatar = new URL(String(user.avatar_url || ''));
      if (parsedAvatar.protocol === 'https:') safeAvatar = parsedAvatar.href;
    } catch {
      safeAvatar = '';
    }

    const sessionToken = await createSession(
      {
        githubId: user.id,
        login: user.login,
        name: user.name ?? null,
        avatar_url: safeAvatar,
        accessToken: tokenJson.access_token,
      },
      req.headers.get('user-agent') || '',
    );
    await audit('login');

    const res = NextResponse.redirect(`${origin}/dashboard`);
    res.cookies.set(STATE_COOKIE, '', { ...cookieOptions, maxAge: 0 });
    res.cookies.set(SESSION_COOKIE, sessionToken, {
      ...cookieOptions,
      maxAge: lifetime,
    });
    return res;
  } catch {
    return fail('token');
  }
}
