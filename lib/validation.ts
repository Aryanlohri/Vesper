export function validOwner(s: string) {
  return /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(s);
}
export function validRepo(s: string) {
  return /^[a-z\d_.-]{1,100}$/i.test(s) && s !== '.' && s !== '..';
}
export function validPair(s: string) {
  const parts = s.split('/');
  return parts.length === 2 && validOwner(parts[0]) && validRepo(parts[1]);
}
export function parsePR(s: string) {
  const m =
    /^(?:https?:\/\/(?:www\.)?github\.com\/([^/]+)\/([^/]+)\/pull\/([1-9]\d{0,9})\/?|([^/]+)\/([^/#]+)#([1-9]\d{0,9}))$/i.exec(
      s.trim(),
    );
  if (!m) return;
  const [owner, repo, num] = m.slice(m[1] ? 1 : 4);
  if (validOwner(owner) && validRepo(repo)) return { owner, repo, num };
}
export function safeHistoryUrl(raw: string) {
  try {
    const u = new URL(raw);
    if (['http:', 'https:'].includes(u.protocol)) return u.origin + u.pathname;
  } catch {}
  return '';
}
export function repoHref(fullName: string) {
  if (!validPair(fullName)) return '/dashboard';
  const [owner, repo] = fullName.split('/');
  return `/repo/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
}
export function safeGitHubRepoUrl(raw: string) {
  try {
    const u = new URL(raw);
    if (u.protocol === 'https:' && (u.hostname === 'github.com' || u.hostname === 'www.github.com')) {
      return u.origin + u.pathname.replace(/\/+$/, '');
    }
  } catch {}
  return 'https://github.com';
}
export function githubBlobUrl(repoHtmlUrl: string, branch: string, filePath: string) {
  const base = safeGitHubRepoUrl(repoHtmlUrl);
  const safePath = filePath.split('/').filter(Boolean).map(encodeURIComponent).join('/');
  return `${base}/blob/${encodeURIComponent(branch)}/${safePath}`;
}
export function githubProfileUrl(login: string) {
  return `https://github.com/${encodeURIComponent(login.replace(/^@/, ''))}`;
}
export function escapeMarkup(s: string) {
  return s
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
export function safeHexColor(color: string, fallback = '#ece8e1') {
  return /^#[0-9a-f]{3,8}$/i.test(color) ? color : fallback;
}
