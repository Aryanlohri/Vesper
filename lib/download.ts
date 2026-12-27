import { cleanText, jsonExport, safeSvg } from './exports';
import { notify } from './feedback';

export function download(filename: string, format: 'csv' | 'svg' | 'json', build: () => string) {
  try {
    const value = build();
    const text =
      format === 'svg'
        ? safeSvg(value)
        : format === 'json'
          ? jsonExport(JSON.parse(value))
          : cleanText(value);
    const type = { svg: 'image/svg+xml', csv: 'text/csv', json: 'application/json' }[format];
    if (format === 'svg') {
      const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
      if (doc.documentElement.localName !== 'svg' || doc.querySelector('parsererror')) throw Error();
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
    a.download = cleanText(filename).replace(/[^a-z0-9._-]/gi, '_');
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1200);
    return true;
  } catch {
    notify('Export stopped. Check the report format and 2 MiB limit.');
    return false;
  }
}
