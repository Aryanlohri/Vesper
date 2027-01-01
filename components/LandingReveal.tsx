'use client';

import { Moon } from './Moon';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const SEEN_KEY = 'wg:intro-seen-v2';
const MAX_WAIT = 3600;
const faces = [
  '400 1em var(--font-display)',
  'italic 400 1em var(--font-display)',
  '400 1em "DM Sans"',
  '400 1em "IBM Plex Mono"',
];
const RELEASE_MS = 560;

function finish() {
  document.documentElement.dataset.intro = 'seen';
  try {
    sessionStorage.setItem(SEEN_KEY, '1');
  } catch {
    // The in-memory flag also covers client navigation with storage disabled.
  }
}

export function LandingReveal({ heroReady }: { heroReady: boolean }) {
  const seed = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<'loading' | 'opening' | 'done'>('loading');
  const [fonts, setFonts] = useState(0);
  const [expired, setExpired] = useState(false);
  const ready = heroReady && fonts === faces.length;

  const done = phase === 'done';

  function skip() {
    finish();
    setPhase('done');
  }

  useEffect(() => {
    if (done) return;
    const root = document.documentElement;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    if (
      root.dataset.intro !== 'play' ||
      motion.matches ||
      root.dataset.motion === 'reduce' ||
      location.hash
    ) {
      root.dataset.intro = 'seen';
      setPhase('done');
      return;
    }

    let active = true;
    const onKey = (e: KeyboardEvent) => {
      if (['Escape', 'Enter', 'Tab', ' '].includes(e.key)) skip();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('wheel', skip, { passive: true });
    window.addEventListener('touchmove', skip, { passive: true });
    motion.addEventListener('change', skip);
    window.addEventListener('wg-motion', skip);

    // Load only the primary generated next/font family so a missing metric
    // fallback (for example local("Times New Roman") on Linux) cannot reject
    // the promise before the real webfont settles. A failed request still
    // settles its slot so the browser can continue with system fonts.
    const serif = getComputedStyle(root).getPropertyValue('--font-display').split(',')[0].trim();
    for (const face of faces) {
      document.fonts
        .load(face.replace('var(--font-display)', serif))
        .catch(() => [])
        .then(() => {
          if (active) setFonts((n) => n + 1);
        });
    }

    // Other weights load through CSS when used. Experience prefetches tools on intent.
    return () => {
      active = false;
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('wheel', skip);
      window.removeEventListener('touchmove', skip);
      motion.removeEventListener('change', skip);
      window.removeEventListener('wg-motion', skip);
    };
  }, [done]);

  useEffect(() => {
    if (phase !== 'loading') return;
    const deadline = window.setTimeout(() => setExpired(true), MAX_WAIT);
    return () => window.clearTimeout(deadline);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'loading' || (!ready && !expired)) return;
    // Let the eclipse ring join its satellite before the optical release.
    const timer = window.setTimeout(() => setPhase('opening'), expired ? 0 : 190);
    return () => window.clearTimeout(timer);
  }, [phase, ready, expired]);

  useLayoutEffect(() => {
    if (phase !== 'opening') return;
    const timer = window.setTimeout(skip, RELEASE_MS);
    const source = seed.current;
    const target = document.querySelector<HTMLElement>('.wl-hero--landing .wl-moon__canvas');
    const flight: Animation[] = [];
    if (
      source &&
      target &&
      typeof target.animate === 'function' &&
      !expired &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const a = source.getBoundingClientRect();
      const b = target.getBoundingClientRect();
      const dx = a.left + a.width / 2 - b.left - b.width / 2;
      const dy = a.top + a.height / 2 - b.top - b.height / 2;
      // Match the radii of the two projections. Both centers follow the same curve.
      const scale = (Math.min(a.width, a.height) * 0.31) / Math.min(b.width * 0.242, b.height * 0.345);
      if (scale > 0 && Number.isFinite(scale)) {
        const timing = { duration: RELEASE_MS, easing: 'cubic-bezier(.32,.04,.16,1)' };
        flight.push(
          target.animate(
            [
              { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + scale + ')' },
              { transform: 'none' },
            ],
            timing,
          ),
          source.animate(
            [
              { transform: 'none', opacity: 1 },
              { opacity: 0, offset: 0.48 },
              { opacity: 0, transform: 'translate(' + -dx + 'px,' + -dy + 'px) scale(' + 1 / scale + ')' },
            ],
            timing,
          ),
        );
      }
    }
    return () => {
      clearTimeout(timer);
      flight.forEach((animation) => animation.cancel());
    };
  }, [phase, expired]);

  if (done) return null;

  const pct = Math.round((100 * (fonts + Number(heroReady))) / (faces.length + 1));
  const radius = 64;
  const status = ready
    ? 'Ready for orbit'
    : fonts < faces.length
      ? 'Loading typefaces'
      : 'Aligning orbital lens';

  return (
    <div className={`wg-intro wg-intro--${phase}`} onClick={skip}>
      <div className="wg-intro__ambient" aria-hidden="true" />

      <div className="wg-intro__core">
        <div className="wg-intro__orbit" aria-hidden="true">
          <svg viewBox="0 0 160 160" className={ready ? 'wg-intro__svg is-ready' : 'wg-intro__svg'}>
            <circle cx="80" cy="80" r="71.5" pathLength="120" className="wg-intro__scale" />
            {/* Outer delicate dashed meridian ring rotating glacially */}
            <circle cx="80" cy="80" r="75" className="wg-intro__meridian" />
            {/* Inner whisper calibration orbit */}
            <circle cx="80" cy="80" r="69.5" className="wg-intro__cal" />
            {/* Cardinal & diagonal optical ticks */}
            <line x1="80" y1="0" x2="80" y2="7" className="wg-intro__tick" />
            <line x1="80" y1="153" x2="80" y2="160" className="wg-intro__tick" />
            <line x1="0" y1="80" x2="7" y2="80" className="wg-intro__tick" />
            <line x1="153" y1="80" x2="160" y2="80" className="wg-intro__tick" />
            <line x1="23.4" y1="23.4" x2="27.2" y2="27.2" className="wg-intro__tick wg-intro__tick--sub" />
            <line x1="136.6" y1="23.4" x2="132.8" y2="27.2" className="wg-intro__tick wg-intro__tick--sub" />
            <line x1="23.4" y1="136.6" x2="27.2" y2="132.8" className="wg-intro__tick wg-intro__tick--sub" />
            <line
              x1="136.6"
              y1="136.6"
              x2="132.8"
              y2="132.8"
              className="wg-intro__tick wg-intro__tick--sub"
            />
            {/* Main track + synchronized progress arc, soft halo & glowing bead via pathLength=100 */}
            <circle cx="80" cy="80" r={radius} className="wg-intro__track" />
            <circle
              cx="80"
              cy="80"
              r={radius}
              pathLength={100}
              className="wg-intro__ring"
              style={{
                strokeDasharray: '100 100',
                strokeDashoffset: `${100 - pct}`,
              }}
            />
            <circle
              cx="80"
              cy="80"
              r={radius}
              pathLength={100}
              className="wg-intro__sat-halo"
              style={{
                strokeDasharray: '0.01 100',
                strokeDashoffset: `${-pct}`,
              }}
            />
            <circle
              cx="80"
              cy="80"
              r={radius}
              pathLength={100}
              className="wg-intro__sat"
              style={{
                strokeDasharray: '0.01 100',
                strokeDashoffset: `${-pct}`,
              }}
            />
          </svg>
          <div className="obs-seed" ref={seed}>
            <Moon variant="full" interactive={false} introAssemble />
          </div>
        </div>

        <div className="wg-intro__wordmark">Vesper</div>

        <div className="wg-intro__status" role="status">
          <span key={status}>{status}</span>
        </div>

        <div className="wg-intro__meta">
          <span>OBS-01</span>
          <span className="wg-intro__sep" />
          <span>{String(pct).padStart(2, '0')}%</span>
        </div>

        <button type="button" className="wg-intro__hint">
          Click or press Esc to skip
        </button>
      </div>
    </div>
  );
}
