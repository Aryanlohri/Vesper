import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { parsePublicUrl, DestinationError, type probePublic } from './publicUrl.ts';

type Result = Awaited<ReturnType<typeof probePublic>>;
function decode(status: number, body: string): Result {
  if (status === 400) throw new DestinationError();
  if (status === 504) throw new DOMException('Probe deadline', 'TimeoutError');
  if (status !== 200 || body.length > 131072) throw Error('Worker unavailable');
  const result = JSON.parse(body);
  parsePublicUrl(result.res.url);
  result.res.headers = new Headers(result.res.headers);
  return result;
}

export async function measure(input: string, signal: AbortSignal): Promise<Result> {
  const target = parsePublicUrl(input).href;
  if (target.length > 2048) throw new DestinationError();
  const endpoint = process.env.PROBE_SERVICE_URL,
    key = process.env.PROBE_SERVICE_KEY;
  if (endpoint || key || process.env.REQUIRE_PROBE_SERVICE === '1') {
    if (!endpoint || !key || key.length < 32) throw Error('Probe service not configured');
    const url = new URL(endpoint);
    if (url.protocol !== 'https:' && !['http://127.0.0.1:8787', 'http://probe:8787'].includes(url.origin))
      throw Error('Invalid worker origin');
    const response = await fetch(new URL('/measure', url), {
      method: 'POST',
      body: target,
      headers: { authorization: 'Bearer ' + key },
      redirect: 'error',
      cache: 'no-store',
      signal,
    });
    return decode(response.status, await response.text());
  }
  // Single-host installs use a short-lived process with an empty environment.
  return new Promise((resolve, reject) => {
    const worker = spawn(
      process.execPath,
      ['--max-old-space-size=64', '--no-warnings', join(process.cwd(), 'service', 'probe.mjs'), '--once'],
      { env: { NODE_ENV: 'production' }, windowsHide: true, signal, stdio: ['pipe', 'pipe', 'ignore'] },
    );
    let output = '';
    worker.stdout.setEncoding('utf8');
    worker.stdout.on('data', (chunk) => {
      output += chunk;
      if (output.length > 131072) worker.kill();
    });
    worker.stdin.on('error', reject);
    worker.once('error', reject);
    worker.once('close', () => {
      try {
        const { status, data } = JSON.parse(output);
        resolve(decode(status, data));
      } catch (err) {
        reject(err);
      }
    });
    worker.stdin.end(target);
  });
}
