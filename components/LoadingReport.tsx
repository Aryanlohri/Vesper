export function LoadingReport({ label }: { label: string }) {
  return (
    <main className="wg-page" aria-busy="true">
      <div className="obs-skeleton__head">
        <span className="obs-skeleton__ring" aria-hidden="true" />
        <span className="obs-label" role="status">
          {label} · Retrieving public data
        </span>
      </div>
      <div className="obs-skeleton">
        <section />
        <div />
        <div />
        <div />
        <div />
        <section />
      </div>
    </main>
  );
}
