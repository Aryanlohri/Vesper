// Node 24 only. No application credentials, cookies or application code.
import { createServer } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { probePublic, DestinationError } from '../lib/publicUrl.ts';

async function measure(body, signal) {
  try {
    const value = await probePublic(body, signal);
    return [
      200,
      JSON.stringify({ ...value, res: { ...value.res, headers: Object.fromEntries(value.res.headers) } }),
    ];
  } catch (err) {
    return [err instanceof DestinationError ? 400 : signal.aborted ? 504 : 502, '{}'];
  }
}
async function read(stream) {
  let input = '';
  stream.setEncoding('utf8');
  for await (const part of stream) {
    input += part;
    if (input.length > 2048) throw Error();
  }
  return input;
}

if (process.argv[2] === '--once') {
  const body = await read(process.stdin);
  const [status, data] = await measure(body, AbortSignal.timeout(7500));
  process.stdout.write(JSON.stringify({ status, data }));
} else {
  const key = process.env.PROBE_SERVICE_KEY;
  if (!key || !/^[!-~]{32,512}$/.test(key))
    throw Error('Set a dedicated service key of at least 32 characters.');
  const expected = Buffer.from('Bearer ' + key);
  let active = 0;
  const server = createServer(
    { requestTimeout: 10000, headersTimeout: 5000, maxHeaderSize: 4096 },
    async (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Content-Type', 'application/json');
      // Liveness only. No DNS lookup, target access or configuration disclosure.
      if (req.method === 'GET' && req.url === '/healthz') return res.writeHead(204).end();
      const auth = Buffer.from(req.headers.authorization || '');
      if (
        req.method !== 'POST' ||
        req.url !== '/measure' ||
        auth.length !== expected.length ||
        !timingSafeEqual(auth, expected)
      )
        return res.writeHead(403).end('{}');
      if (req.headers['content-encoding']) {
        return res.writeHead(415).end('{}');
      }
      if (active >= 8) return res.writeHead(503).end('{}');
      active++;
      const stop = new AbortController();
      const deadline = setTimeout(() => {
        stop.abort();
        res.destroy();
      }, 9500);
      deadline.unref();
      res.on('close', () => stop.abort());
      try {
        const [status, data] = await measure(
          await read(req),
          AbortSignal.any([stop.signal, AbortSignal.timeout(7500)]),
        );
        res.writeHead(status).end(data);
      } catch {
        res.writeHead(400).end('{}');
      } finally {
        clearTimeout(deadline);
        active--;
      }
    },
  );
  server.maxConnections = 32;
  server.setTimeout(10000, (socket) => socket.destroy());
  server.listen(Number(process.env.PORT || 8787), process.env.PROBE_BIND || '127.0.0.1', () =>
    console.log(server.address().port),
  );
}
