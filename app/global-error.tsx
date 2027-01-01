'use client';

import { ErrorScene } from '@/components/ErrorScene';

export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="en">
      <head>
        <title>500 · Signal interrupted — Vesper</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex" />
      </head>
      <body style={{ margin: 0 }}>
        <ErrorScene code={500} retry={retry} standalone />
      </body>
    </html>
  );
}
