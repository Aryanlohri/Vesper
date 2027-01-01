import { messages } from './errors.ts';

export const icons = {
  home: 'M19 12H5m6-6-6 6 6 6',
  dashboard: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  retry: 'M4 11a8 8 0 1 1 2 6M4 5v6h6',
  login: 'M4 12h12m-5-5 5 5-5 5M16 4h4v16h-4',
  tools: 'm8 7-5 5 5 5m8-10 5 5-5 5m-3-13-2 16',
};

type Action = { icon: keyof typeof icons; href?: string; label: string };
const home: Action = { icon: 'home', href: '/', label: 'Return home' };
const dashboard: Action = { icon: 'dashboard', href: '/dashboard', label: 'Dashboard' };
const blackbox: Action = { icon: 'tools', href: '/blackbox', label: 'Blackbox' };

function recovery(code: number, retry: boolean, challenge: boolean): Action[] {
  if (retry) return [{ icon: 'retry', label: 'Try again' }, home];
  if (challenge) return [{ icon: 'login', href: '/verify', label: 'Verify this browser' }, home];
  if (code === 401) return [{ icon: 'login', href: '/login', label: 'Sign in' }, home];
  return [home, code === 503 || code === 429 ? blackbox : dashboard];
}

export function errorContent(code: number, retry = false, challenge = false) {
  const [title, detail] = challenge
    ? ['Browser check', 'Verify your browser to continue to Vesper.']
    : (messages[code] ?? messages[500]);
  const split = title.lastIndexOf(' ');
  return {
    digits: String(code),
    lead: title.slice(0, split),
    accent: title.slice(split + 1),
    detail,
    actions: recovery(code, retry, challenge),
  };
}
