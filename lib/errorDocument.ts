import { errorStyles } from '../components/errorStyles.ts';
import { errorContent, icons } from './errorContent.ts';

// The proxy can reject a document before Next renders the app. No scripts, remote
// assets, reflected request data or React renderer are needed on this path.
const documents = new Map<string, string>();
const escapeText = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function errorDocument(code: 400 | 403 | 429 | 503, challenge: boolean) {
  const key = code + (challenge ? '-verify' : '');
  const cached = documents.get(key);
  if (cached) return cached;
  const { digits, lead, accent, detail, actions } = errorContent(code, false, challenge);
  const links = actions
    .map(
      ({ href, icon, label }) =>
        `<a href="${href}"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[icon]}"/></svg>${escapeText(label)}</a>`,
    )
    .join('');
  const center =
    digits[1] === '0' ? '<div class="vs-planet"></div>' : `<span class="vs-digit">${digits[1]}</span>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
    <title>${code} · ${escapeText(lead)} ${escapeText(accent)} — Vesper</title><style>${errorStyles}</style></head>
    <body style="margin:0"><main class="vs-error vs-standalone" aria-labelledby="vs-error-title">
    <a class="vs-brand" href="/">Vesper</a>
    <div class="vs-chart" aria-hidden="true">
      <svg class="vs-sky" viewBox="0 0 1000 350" fill="none"><ellipse cx="500" cy="175" rx="423" ry="77" transform="rotate(-10 500 175)" stroke="currentColor" opacity=".2"/></svg>
      <span class="vs-digit">${digits[0]}</span><div class="vs-dial"><div class="vs-index"></div>${center}</div><span class="vs-digit">${digits[2]}</span>
    </div>
    <div class="vs-message"><div class="vs-status">Error ${code}</div>
      <h1 id="vs-error-title">${escapeText(lead)} <em>${escapeText(accent)}.</em></h1>
      <p>${escapeText(detail)}</p><div class="vs-recovery">${links}</div>
    </div></main></body></html>`;
  documents.set(key, html);
  return html;
}
