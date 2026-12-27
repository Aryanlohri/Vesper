import { validOwner, validPair, safeHistoryUrl } from './validation.ts';
export type Snapshot = {
  name: string;
  time: number;
  score: number;
  grade: string;
  bus: number;
  activity: number[];
  share: number;
  people?: { name: string; share: number }[];
  days?: number;
};
export type Entry = { label: string; href: string; metric: string; time: number };
export type Investigation = { name: string; notes: string; entries: Entry[] };
export function reportPath(raw: string) {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.length > 4096) return '';
  try {
    const url = new URL(raw, 'https://vesper.invalid');
    if (url.origin !== 'https://vesper.invalid') return '';
    const path = url.pathname,
      q = url.searchParams;
    if (path.startsWith('/repo/') && validPair(path.slice(6))) {
      const lens = q.get('tab') || '';
      return path + (['bus', 'blast', 'graveyard', 'tarot'].includes(lens) ? '?tab=' + lens : '');
    }
    if (/^\/(night-watch|org)\//.test(path) && validOwner(path.split('/').slice(2).join('/'))) return path;
    if (['/blackbox', '/crime-scene', '/arena'].includes(path)) return path;
    if (['/war', '/dark-matter', '/speed-duel'].includes(path)) {
      const kept = new URLSearchParams();
      for (const k of path === '/dark-matter' ? ['url'] : ['a', 'b']) {
        const v = q.get(k) || '';
        const clean = path === '/war' ? (validPair(v) || validOwner(v) ? v : '') : safeHistoryUrl(v);
        if (clean) kept.set(k, clean);
      }
      return path + (kept.size ? '?' + kept : '');
    }
  } catch {}
  return '';
}
export function snapshots(input: unknown): Snapshot[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter(
      (s): s is Snapshot =>
        s &&
        typeof s.name === 'string' &&
        validPair(s.name) &&
        Number.isFinite(s.time) &&
        typeof s.grade === 'string' &&
        [s.score, s.bus, s.share].every(Number.isFinite) &&
        Array.isArray(s.activity) &&
        s.activity.length === 24 &&
        s.activity.every(Number.isFinite) &&
        (!s.people ||
          (Array.isArray(s.people) &&
            s.people.every((p: any) => p && typeof p.name === 'string' && Number.isFinite(p.share)))),
    )
    .sort((a, b) => a.time - b.time)
    .slice(-96);
}
export function books(input: unknown): Investigation[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter((b) => typeof b?.name === 'string' && typeof b.notes === 'string' && Array.isArray(b.entries))
    .slice(0, 16)
    .map((b) => ({
      name: b.name.slice(0, 80),
      notes: b.notes.slice(0, 4000),
      entries: b.entries
        .filter(
          (e: Entry) =>
            e &&
            typeof e.label === 'string' &&
            typeof e.metric === 'string' &&
            Number.isFinite(e.time) &&
            reportPath(e.href),
        )
        .slice(0, 32)
        .map((e: Entry) => ({
          label: e.label.slice(0, 160),
          metric: e.metric.slice(0, 250),
          time: e.time,
          href: reportPath(e.href),
        })),
    }));
}
export function stored(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem('wg:' + key) || '[]');
  } catch {
    return [];
  }
}
export function briefing(name: string, rows: Snapshot[]) {
  const matching = rows.filter((row) => row.name.toLowerCase() === name.toLowerCase());
  const last = matching.at(-1),
    previous = matching.at(-2);
  if (!last) return { text: 'Open a dossier to start tracking.', last };
  const changes: string[] = [];
  if (previous) {
    const delta = last.score - previous.score;
    if (delta) changes.push((delta > 0 ? '+' : '') + delta + ' readiness');
    if (last.bus !== previous.bus) changes.push('Bus factor ' + previous.bus + ' → ' + last.bus);
    const total = (s: Snapshot) => s.activity.reduce((a, b) => a + b, 0);
    if (total(last) < total(previous)) changes.push('Fewer commits in sample');
  }
  if (last.bus === 1) changes.push('Review ownership');
  if ((last.days ?? 0) > 90) changes.push('Check maintenance');
  return { last, text: changes.join(' · ') || (previous ? 'No material change' : 'First measurement') };
}
