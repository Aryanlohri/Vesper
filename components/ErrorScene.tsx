import type { ReactNode } from 'react';
import { errorContent, icons } from '../lib/errorContent';
import { errorStyles } from './errorStyles';

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="17"
      height="17"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[name]} />
    </svg>
  );
}

// Static coordinates keep the sky identical before and after hydration.
function Sky() {
  const stars = [
    [68, 95],
    [110, 216],
    [175, 66],
    [218, 276],
    [276, 125],
    [302, 303],
    [331, 53],
    [378, 251],
    [426, 38],
    [567, 310],
    [643, 47],
    [693, 294],
    [733, 243],
    [778, 73],
    [817, 295],
    [872, 120],
    [922, 228],
    [976, 63],
  ];
  return (
    <svg className="vs-sky" viewBox="0 0 1000 350" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth=".8">
        <ellipse cx="500" cy="175" rx="423" ry="77" transform="rotate(-10 500 175)" opacity=".2" />
        <path d="M106 219Q34 287 242 268M737 80Q973 53 882 139" strokeDasharray="1 5" opacity=".36" />
        <path d="M58 175h38m808 0h38M77 169v12m846-12v12" opacity=".45" />
      </g>
      {stars.map(([x, y], i) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r={i % 3 === 0 ? 1.45 : 1}
          fill="currentColor"
          opacity={i % 2 === 0 ? 0.7 : 0.38}
        />
      ))}
      {[
        [178, 179, 1],
        [794, 195, 0.8],
        [355, 73, 0.54],
        [669, 261, 0.5],
        [847, 79, 0.54],
      ].map(([x, y, k]) => (
        <path
          className="vs-flare"
          key={x}
          transform={`translate(${x} ${y}) scale(${k})`}
          fill="currentColor"
          d="M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12"
        />
      ))}
    </svg>
  );
}

type SceneProps = {
  code: number;
  moon?: ReactNode;
  retry?: () => void;
  standalone?: boolean;
};

// The root boundary can render without the app layout or its providers.
// Only the regular app supplies a live Moon. Recovery must work with plain links.
export function ErrorScene({ code, moon, retry, standalone }: SceneProps) {
  const { digits, lead, accent, detail, actions } = errorContent(code, !!retry);
  return (
    <main className={'vs-error' + (standalone ? ' vs-standalone' : '')} aria-labelledby="vs-error-title">
      <style>{errorStyles}</style>
      {standalone && (
        <a className="vs-brand" href="/">
          Vesper
        </a>
      )}
      <div className="vs-chart" aria-hidden="true">
        <Sky />
        <span className="vs-digit">{digits[0]}</span>
        <div className="vs-dial">
          <div className="vs-index" />
          {digits[1] === '0' ? (
            <>
              <div className="vs-planet" />
              {moon}
            </>
          ) : (
            <span className="vs-digit">{digits[1]}</span>
          )}
        </div>
        <span className="vs-digit">{digits[2]}</span>
      </div>
      <div className="vs-message">
        <div className="vs-status">Error {code}</div>
        <h1 id="vs-error-title">
          {lead} <em>{accent}.</em>
        </h1>
        <p>{detail}</p>
        <div className="vs-recovery">
          {actions.map(({ icon, label, href }) =>
            href ? (
              <a key={icon} href={href}>
                <Icon name={icon} />
                {label}
              </a>
            ) : (
              <button key={icon} type="button" onClick={retry}>
                <Icon name={icon} />
                {label}
              </button>
            ),
          )}
        </div>
      </div>
    </main>
  );
}
