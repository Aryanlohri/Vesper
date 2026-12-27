import { cleanText, markdown } from './exports';
export function notify(message: string, undo?: () => void) {
  window.dispatchEvent(new CustomEvent('wg-notify', { detail: { message, undo } }));
}
export async function copy(text: string, format: 'text' | 'markdown' = 'text') {
  try {
    await navigator.clipboard.writeText(format === 'markdown' ? markdown(text) : cleanText(text));
    return true;
  } catch {
    notify('Clipboard unavailable. Check browser permissions.');
    return false;
  }
}
