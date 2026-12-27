'use client';
import { useEffect, useState } from 'react';
import { MODULES } from '@/lib/router';
import type { RepoForensicsReport } from '@/lib/github';
import { Notebook } from './Notebook';
import './dossier.css';

type Lens =
  | 'night'
  | 'blast'
  | 'graveyard'
  | 'war'
  | 'bus'
  | 'tarot'
  | 'probe'
  | 'speed'
  | 'log'
  | 'diff'
  | 'arena'
  | 'org';
const lenses: Lens[] = [
  'night',
  'blast',
  'graveyard',
  'war',
  'bus',
  'tarot',
  'probe',
  'speed',
  'log',
  'diff',
  'arena',
  'org',
];
type Advice = [string, string, string];
type Props = {
  lens: Lens;
  subject: string;
  sample: string;
  source: string;
  metric: string;
  href?: string;
  time?: number;
  advice?: Advice[];
  children?: React.ReactNode;
};

// A reproducible ornament for each observation. Never derive its seed from raw logs or diffs.
function plateNumber(s: string) {
  let n = 17;
  for (const c of s) n = (n * 31 + c.charCodeAt(0)) % 999983;
  return n;
}
function Plate({ lens, seed }: { lens: Lens; seed: number }) {
  const dots = Array.from({ length: 12 }, (_, i) => [10 + i * 12, 14 + ((seed * (i + 7) + i * i * 11) % 42)]);
  return (
    <svg
      className="vs-plate"
      aria-hidden="true"
      viewBox="0 0 152 72"
      stroke="currentColor"
      strokeWidth=".85"
      fill="none"
    >
      <path d="M3 9V3H9M143 3H149V9M149 63V69H143M9 69H3V63" opacity=".45" />
      <path d="M5 36H147" strokeDasharray="1 5" opacity=".55" />
      {lens === 'night' && <polyline points={dots.map((p) => p.join(',')).join(' ')} opacity=".6" />}
      {['night', 'org'].includes(lens) &&
        dots.map(([x, y]) => (
          <circle
            key={x}
            cx={x}
            cy={lens === 'org' ? 18 + (y % 4) * 11 : y}
            r={1 + (y % 3)}
            fill="currentColor"
          />
        ))}
      {lens === 'blast' &&
        [7, 13, 22, 30].map((r) => (
          <circle key={r} cx={56 + (seed % 40)} cy="36" r={r} opacity={1 - r / 45} />
        ))}
      {lens === 'graveyard' &&
        [0, 1, 2, 3, 4].map((n) => (
          <circle key={n} cx={34 + 21 * n} cy="36" r={16 + (seed % 6)} opacity={1 - n * 0.18} />
        ))}
      {lens === 'war' &&
        [-1, 1].map((n) => (
          <g key={n}>
            <circle cx={76 + n * 38} cy="36" r={15 + (seed % 9)} />
            <ellipse
              cx={76 + n * 38}
              cy="36"
              rx="32"
              ry="10"
              transform={'rotate(' + n * 24 + ' ' + (76 + n * 38) + ' 36)'}
            />
          </g>
        ))}
      {lens === 'bus' && dots.map(([x, y]) => <path key={x} d={'M76 36L' + x + ' ' + y + 'h4'} />)}
      {lens === 'tarot' &&
        [-1, 0, 1].map((n) => (
          <g key={n} transform={'rotate(' + n * 13 + ' 76 70)'}>
            <rect width="32" height="46" rx="3" x={60 + n * 29} y="12" />
            <circle cx={76 + n * 29} cy="35" r={5 + (seed % 6)} />
          </g>
        ))}
      {lens === 'probe' &&
        dots.map(([x]) => (
          <path
            key={x}
            d={'M' + x + ' 8 Q' + (x < 76 ? x - 20 - (seed % 12) : x + 20 + (seed % 12)) + ' 36 ' + x + ' 64'}
          />
        ))}
      {lens === 'speed' &&
        dots
          .slice(0, 6)
          .map(([x, y], i) => <path key={i} d={'M' + x + ' ' + (16 + 8 * i) + 'h' + (y + 19)} />)}
      {lens === 'log' && (
        <polyline points={dots.map(([x, y]) => x + ',' + y + ' ' + (x + 5) + ',' + (72 - y)).join(' ')} />
      )}
      {lens === 'diff' &&
        dots.map(([x, y], i) => (
          <path key={x} d={'M' + x + ' 55V' + y + 'h7'} strokeDasharray={i % 2 ? '2 2' : 'none'} />
        ))}
      {lens === 'arena' && (
        <circle
          cx="76"
          cy="36"
          r="24"
          strokeWidth="7"
          strokeDasharray="1 4"
          transform={'rotate(' + (seed % 30) + ' 76 36)'}
        />
      )}
    </svg>
  );
}
export function Dossier({ lens, subject, sample, source, metric, href, time, advice = [], children }: Props) {
  const index = lenses.indexOf(lens);
  const title = MODULES.find((m) => Number(m.number) === index + 1)?.name || 'Organization matrix';
  const seed = plateNumber([lens, subject, sample, metric].join('|'));
  const [opened, stamp] = useState<number>();
  useEffect(() => stamp(Date.now()), [seed]);
  const date = time || opened;
  return (
    <section className="vs-dossier" data-instrument={lens} aria-label={title + ' report'}>
      <div className="vs-cover">
        <Plate seed={seed} lens={lens} />
        <div>
          <span className="obs-label">
            {title} · № {String(seed).padStart(6, '0')}
          </span>
          <h2>{subject}</h2>
          <small>
            {sample} · {time ? 'Fetched' : 'Generated'}{' '}
            {date ? new Date(date).toISOString().slice(0, 16).replace('T', ' ') + ' UTC' : '…'}
          </small>
        </div>
        <div className="no-print">
          <Notebook report={{ label: title + ' · ' + subject, metric, href }} />
        </div>
      </div>
      <details className="vs-evidence">
        <summary>Analysis coverage · {metric}</summary>
        <p>{source}</p>
        {children}
        {advice.map(([finding, why, action], i) => (
          <article key={i}>
            <strong>{finding}</strong>
            <p>{why}</p>
            <p>
              <b>Next step</b> {action}
            </p>
          </article>
        ))}
      </details>
    </section>
  );
}

export function RepoEvidence({
  data,
  lens,
}: {
  data: RepoForensicsReport;
  lens: 'blast' | 'graveyard' | 'bus' | 'tarot';
}) {
  const { repo, busFactor, graveyard, blastRadius, hygiene } = data;
  const lead = busFactor.contributors[0],
    hot = blastRadius.hotFiles[0];
  const notes: Advice[] = [];
  if (lead && busFactor.score <= 2)
    notes.push([
      '@' + lead.login + ' authored ' + lead.sharePct + '% of sampled commits.',
      'A small group carries most of the maintenance context.',
      'Pair another reviewer with the lead on frequently edited files.',
    ]);
  if (hot)
    notes.push([
      hot.path + ' changed in ' + hot.touches + ' sampled diffs.',
      'Frequent edits increase the value of targeted regression checks.',
      'Review the latest changes and cover the most common failure path.',
    ]);
  if (graveyard.daysSincePush > 90 || repo.archived)
    notes.push([
      graveyard.daysSincePush + ' days since the latest push.',
      'Activity alone cannot establish support status.',
      'Check the release policy and maintained alternatives before upgrading.',
    ]);
  if (hygiene.advisories.length)
    notes.push([
      hygiene.advisories.length + ' advisory matches.',
      'A manifest match may differ from the deployed version.',
      'Verify the resolved versions in the lockfile against the linked advisories.',
    ]);
  return (
    <Dossier
      lens={lens}
      subject={repo.full_name}
      metric={'Readiness ' + data.readiness.score + '/100'}
      sample={data.commitCount + ' commits · ' + data.sampledDiffs + ' diffs'}
      time={data.fetchedAt}
      advice={notes}
      source="Commit and diff counts are observations from GitHub. The grade, risk and revival odds are estimates from this sample. Tarot is an interpretation."
    >
      <p>
        {busFactor.contributors.length} contributor records · Dependency evidence{' '}
        {hygiene.depCount === null ? 'unavailable' : 'partial (manifest only)'} ·{' '}
        {data.sampledDiffs ? 'Sampled changes' : 'No diff evidence'}
      </p>
    </Dossier>
  );
}
