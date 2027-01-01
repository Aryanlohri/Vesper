'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, useRef } from 'react';
import { playTick } from '@/lib/sound';
import { reduced } from './Instruments';
import 'lenis/dist/lenis.css';

type Note = { message: string; undo?: () => void; id: number };
function Notices() {
  const [notes, set] = useState<Note[]>([]);
  useEffect(() => {
    let id = 0;
    const timers = new Set<number>();
    function add(e: Event) {
      const item = { ...(e as CustomEvent).detail, id: ++id };
      playTick();
      set((n) => [...n.slice(-2), item]);
      const timer = window.setTimeout(() => {
        set((n) => n.filter((t) => t.id !== item.id));
        timers.delete(timer);
      }, 4500);
      timers.add(timer);
    }
    window.addEventListener('wg-notify', add);
    return () => {
      window.removeEventListener('wg-notify', add);
      timers.forEach(clearTimeout);
    };
  }, []);
  return (
    <aside className="obs-notes" aria-live="polite">
      {notes.map((n) => (
        <div key={n.id}>
          <i /> {n.message}{' '}
          {n.undo && (
            <button
              onClick={() => {
                n.undo?.();
                set((ns) => ns.filter((t) => t !== n));
              }}
            >
              Undo
            </button>
          )}
        </div>
      ))}
    </aside>
  );
}

// Capture the real canvas or title before navigation. Animate only after the destination exists.
function transitions() {
  let pending: { node: HTMLElement; rect: DOMRect; selector: string; path: string } | undefined,
    timeout = 0,
    frame = 0;
  let active: Animation | undefined;
  const cleanup = () => {
    cancelAnimationFrame(frame);
    active?.cancel();
    active = undefined;
    observe.disconnect();
    pending?.node.remove();
    pending = undefined;
    clearTimeout(timeout);
  };
  function capture(e: MouseEvent) {
    const link = (e.target as Element)?.closest<HTMLAnchorElement>('a[href]');
    if (
      !link ||
      link.origin !== location.origin ||
      link.target ||
      link.download ||
      link.hasAttribute('download') ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      e.button ||
      reduced()
    )
      return;
    cleanup();
    const isRepo = link.pathname.startsWith('/repo/') && link.matches('.dash-repo-open');
    const returning = link.pathname === '/' || (link.pathname === '/dashboard' && location.pathname !== '/');
    document.documentElement.dataset.direction = returning ? 'back' : 'forward';
    let source = isRepo
      ? link.querySelector<HTMLElement>('strong,h3')
      : (document.querySelector<HTMLCanvasElement>(
          '.wl-hero--landing canvas,.dash-hero-grid canvas,.wg-page__hero canvas,.obs-duel canvas',
        ) ??
        link.querySelector<HTMLElement>('.lp-index__name,h3,strong') ??
        link);
    if (!source || source.closest('dialog') || link.pathname === location.pathname) return;
    if (source instanceof HTMLCanvasElement && source.getBoundingClientRect().bottom < 0) {
      source = link.querySelector<HTMLElement>('.lp-index__name,h3,strong') ?? link;
    }
    const rect = source.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > innerHeight) return;
    // A detached image or a plain span preserves the source without duplicating live links or IDs.
    const node =
      source instanceof HTMLCanvasElement ? document.createElement('canvas') : document.createElement('span');
    const style = getComputedStyle(source);
    if (source instanceof HTMLCanvasElement && node instanceof HTMLCanvasElement) {
      const ratio = Math.min(1, 1024 / source.width);
      node.width = Math.round(source.width * ratio);
      node.height = Math.round(source.height * ratio);
      node.getContext('2d')?.drawImage(source, 0, 0, node.width, node.height);
      node.style.maskImage = style.maskImage;
    } else {
      node.textContent = source.textContent;
      Object.assign(node.style, {
        font: style.font,
        color: style.color,
        letterSpacing: style.letterSpacing,
        overflow: 'hidden',
      });
    }
    node.setAttribute('aria-hidden', 'true');
    pending = {
      node,
      rect,
      selector: isRepo
        ? '.wg-grade-hero h1 a'
        : source instanceof HTMLCanvasElement
          ? '.dash-hero-grid canvas,.wl-hero--landing canvas,.wg-page__hero canvas,.obs-duel canvas'
          : '.vs-cover h2,.wg-page h1,.dash-header h1,.auth-shell h1,.lp-hero-title',
      path: link.pathname,
    };
    observe.observe(document.body, { childList: true, subtree: true });
    timeout = window.setTimeout(cleanup, 5000);
  }
  const observe = new MutationObserver(() => {
    if (!pending || location.pathname !== pending.path) return;
    const target = document.querySelector(pending.selector);
    if (!target) return;
    const { rect, node } = pending;
    pending = undefined;
    clearTimeout(timeout);
    observe.disconnect();
    frame = requestAnimationFrame(() => {
      if (!target.isConnected || reduced()) return;
      const end = target.getBoundingClientRect();
      if (!rect.width || !rect.height || !end.width || end.top > innerHeight || end.bottom < 0) return;
      Object.assign(node.style, {
        position: 'fixed',
        top: rect.top + 'px',
        left: rect.left + 'px',
        width: rect.width + 'px',
        height: rect.height + 'px',
        zIndex: 80,
        pointerEvents: 'none',
        transformOrigin: 'center',
        whiteSpace: 'nowrap',
      });
      document.body.appendChild(node);
      const dx = end.left - rect.left + (end.width - rect.width) / 2;
      const dy = end.top - rect.top + (end.height - rect.height) / 2;
      const scale =
        node instanceof HTMLCanvasElement
          ? Math.min(end.width / rect.width, end.height / rect.height)
          : Math.min(1.6, Math.max(0.72, end.height / rect.height));
      const anim = node.animate(
        [
          { opacity: 0.74, transform: 'none' },
          { opacity: 0, transform: 'translate3d(' + dx + 'px,' + dy + 'px,0) scale(' + scale + ')' },
        ],
        {
          duration:
            parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vs-route')) || 480,
          easing: 'cubic-bezier(.2,.65,.24,1)',
        },
      );
      active = anim;
      anim.onfinish = () => {
        node.remove();
        if (active === anim) active = undefined;
      };
      anim.oncancel = () => node.remove();
    });
  });
  const motion = matchMedia('(prefers-reduced-motion:reduce)');
  motion.addEventListener('change', cleanup);
  window.addEventListener('wg-motion', cleanup);
  window.addEventListener('popstate', cleanup);
  document.addEventListener('click', capture, true);
  return () => {
    cleanup();
    motion.removeEventListener('change', cleanup);
    window.removeEventListener('wg-motion', cleanup);
    window.removeEventListener('popstate', cleanup);
    document.removeEventListener('click', capture, true);
  };
}

export function Experience() {
  const path = usePathname(),
    [focus, setFocus] = useState(false);
  const cursor = useRef<HTMLSpanElement>(null);
  const workspace =
    /^\/(dashboard|repo|night-watch|war|blackbox|arena|crime-scene|speed-duel|org|dark-matter)(\/|$)/.test(
      path,
    );
  useEffect(transitions, []);
  const router = useRouter();
  const returning = useRef(false);
  const historyPositions = useRef(new Map<string, { y: number; href: string }>());
  useEffect(() => {
    const warm = new Set<string>();
    function prepare(event: Event) {
      const link = (event.target as Element)?.closest<HTMLAnchorElement>('a[href]');
      if (
        !link ||
        link.origin !== location.origin ||
        warm.has(link.pathname) ||
        (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
      )
        return;
      const route = link.pathname;
      // Warm presentation code only. Repository and URL requests require navigation.
      if (['/arena', '/crime-scene', '/blackbox', '/privacy'].includes(route)) router.prefetch(route);
      else if (/^\/(repo|night-watch|org|war|speed-duel|dark-matter)(\/|$)/.test(route))
        void import('./Dossier').catch(() => warm.delete(route));
      warm.add(route);
    }
    function remember(e: MouseEvent) {
      const a = (e.target as Element)?.closest<HTMLAnchorElement>('a[href]');
      if (
        !a ||
        a.origin !== location.origin ||
        a.target ||
        e.button ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        a.pathname === location.pathname
      )
        return;
      returning.current = false;
      const positions = historyPositions.current;
      if (positions.size >= 24) positions.delete(positions.keys().next().value!);
      positions.set(location.pathname + location.search, { y: scrollY, href: a.getAttribute('href') || '' });
    }
    function back() {
      returning.current = true;
      document.documentElement.dataset.direction = 'back';
    }
    document.addEventListener('pointerover', prepare);
    document.addEventListener('focusin', prepare);
    document.addEventListener('click', remember, true);
    window.addEventListener('popstate', back);
    return () => {
      document.removeEventListener('pointerover', prepare);
      document.removeEventListener('focusin', prepare);
      document.removeEventListener('click', remember, true);
      window.removeEventListener('popstate', back);
    };
  }, [router]);
  useEffect(() => {
    if (!returning.current) return;
    returning.current = false;
    const pos = historyPositions.current.get(location.pathname + location.search);
    if (!pos) return;
    const frame = requestAnimationFrame(() => {
      window.scrollTo({ top: pos.y, behavior: 'instant' });
      Array.from(document.links)
        .find((a) => a.getAttribute('href') === pos.href && a.getClientRects().length)
        ?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [path]);
  useEffect(() => {
    const scheme = matchMedia('(prefers-color-scheme:light)');
    function sync() {
      if (localStorage.getItem('wg:theme') === 'system')
        document.documentElement.dataset.theme = scheme.matches ? 'paper' : 'eclipse';
    }
    scheme.addEventListener('change', sync);
    return () => scheme.removeEventListener('change', sync);
  }, []);
  useEffect(() => {
    setFocus(false);
    function key(e: KeyboardEvent) {
      if (
        !workspace ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.repeat ||
        document.querySelector('dialog[open]') ||
        (e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable]')
      )
        return;
      if (e.key === 'Escape') setFocus(false);
      if (e.key.toLowerCase() === 'f') setFocus((f) => !f);
    }
    window.addEventListener('keydown', key);
    let stop = () => {},
      generation = 0;
    async function setup() {
      stop();
      const version = ++generation;
      if (
        path !== '/' ||
        (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData ||
        reduced() ||
        !matchMedia('(pointer:fine)').matches
      )
        return;
      const Lenis = await import('lenis').then((m) => m.default).catch(() => null);
      if (!Lenis) return;
      if (version !== generation) return;
      const scroll = new Lenis({
        autoRaf: true,
        lerp: 0.16,
        smoothWheel: true,
        allowNestedScroll: true,
        anchors: true,
        prevent: () => !!document.querySelector('dialog[open]'),
      });
      stop = () => scroll.destroy();
    }
    const motion = matchMedia('(prefers-reduced-motion:reduce)');
    motion.addEventListener('change', setup);
    window.addEventListener('wg-motion', setup);
    void setup();
    return () => {
      generation++;
      stop();
      motion.removeEventListener('change', setup);
      window.removeEventListener('wg-motion', setup);
      window.removeEventListener('keydown', key);
    };
  }, [path, workspace]);
  useEffect(() => {
    document.body.classList.toggle('obs-focus', focus);
    return () => document.body.classList.remove('obs-focus');
  }, [focus]);
  useEffect(() => {
    if (!matchMedia('(pointer:fine)').matches) return;
    let magnet: HTMLElement | null = null;
    let frame = 0;
    let pointer: PointerEvent;
    const motion = matchMedia('(prefers-reduced-motion:reduce)');
    function clear() {
      cancelAnimationFrame(frame);
      frame = 0;
      if (magnet) magnet.style.translate = '';
      magnet = null;
      if (cursor.current) cursor.current.hidden = true;
    }
    function move(e: PointerEvent) {
      if (e.pointerType === 'touch' || motion.matches || document.documentElement.dataset.motion === 'reduce')
        return;
      pointer = e;
      if (!frame) frame = requestAnimationFrame(paint);
    }
    function paint() {
      frame = 0;
      const e = pointer;
      const target = e.target as HTMLElement,
        el = cursor.current;
      if (!el || !target?.isConnected) return clear();
      const next = target.closest<HTMLElement>('.wg-btn--primary,.orbit-top');
      const rect = next?.getBoundingClientRect();
      const action = target.closest('.wl-moon__grab,.lp-index__row,.dash-repo-open,.wg-module-card');
      el.hidden = !action;
      if (action) {
        const label = action.matches('.wl-moon__grab')
          ? '＋ DRAG'
          : action.matches('.dash-repo-open')
            ? 'INSPECT'
            : 'OPEN';
        if (el.textContent !== label) el.textContent = label;
        el.style.transform =
          'translate3d(' +
          Math.min(innerWidth - 82, e.clientX + 15) +
          'px,' +
          Math.min(innerHeight - 38, e.clientY + 16) +
          'px,0)';
      }
      if (magnet && magnet !== next) magnet.style.translate = '';
      magnet = next;
      if (next && rect?.width && rect.height) {
        next.style.translate =
          ((e.clientX - rect.left) / rect.width - 0.5) * 8 +
          'px ' +
          ((e.clientY - rect.top) / rect.height - 0.5) * 6 +
          'px';
      }
    }
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerleave', clear);
    window.addEventListener('blur', clear);
    motion.addEventListener('change', clear);
    window.addEventListener('wg-motion', clear);
    return () => {
      clear();
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerleave', clear);
      window.removeEventListener('blur', clear);
      motion.removeEventListener('change', clear);
      window.removeEventListener('wg-motion', clear);
    };
  }, [path]);
  return (
    <>
      <div className="obs-air" aria-hidden />
      <span className="obs-cursor" hidden ref={cursor} aria-hidden />
      <Notices />
      {workspace && (
        <button
          className="obs-focus-btn"
          aria-pressed={focus}
          onClick={() => setFocus(!focus)}
          title="Toggle focus mode (F)"
        >
          {focus ? 'Exit focus · Esc' : '⛶  Focus'}
        </button>
      )}
    </>
  );
}
