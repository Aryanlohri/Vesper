import { redactSecrets } from './diffScan.ts';

export const MAX_EXPORT = 2 * 1024 * 1024;
export function cleanText(input: string) {
  if (input.length > MAX_EXPORT || new TextEncoder().encode(input).length > MAX_EXPORT)
    throw Error('Export exceeds 2 MiB.');
  return redactSecrets(input).text.replace(
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,
    '',
  );
}
export function csvRow(fields: (string | number)[]) {
  return fields
    .map((value) => {
      const text = cleanText(String(value));
      const protect = typeof value === 'string' && /^(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/u.test(text);
      return '"' + (protect ? "'" : '') + text.replaceAll('"', '""') + '"';
    })
    .join(',');
}
export function markdown(input: string) {
  // Allow the generated same-origin badge. All other report content is plain Markdown.
  return cleanText(input)
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\]\((?!https?:\/\/[a-z0-9.:\-]+\/api\/badge\/[a-z0-9._/-]+\?metric=grade\))/gi, ']\\(')
    .replace(/^\s*\[([^\]]+)\]:/gm, '\\[$1]:');
}
export function jsonExport(input: unknown) {
  const result = JSON.stringify(
    input,
    (_key, value) => (typeof value === 'string' ? cleanText(value) : value),
    2,
  );
  if (!result) throw Error('Invalid report.');
  const text = cleanText(result);
  JSON.parse(text);
  return text;
}
export function safeSvg(svg: string) {
  const text = cleanText(svg);
  // Only accept the passive shapes and internal paint references our renderers emit.
  if (
    /<!|<\?|<\s*(?!\/)(?!svg\b|defs\b|radialGradient\b|stop\b|rect\b|circle\b|ellipse\b|path\b|line\b|text\b|g\b)|\s(?:on[\w:-]+|(?:\w+:)?href|src)\s*=|url\s*\(\s*(?!#)|@import/i.test(
      text,
    )
  )
    throw Error('Invalid report illustration.');
  return text;
}
