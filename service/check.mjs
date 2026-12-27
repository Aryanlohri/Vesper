// Run from a trusted machine with the same server-only settings as the app.
import { probeConfig } from '../lib/probeConfig.ts';
import { measure } from '../lib/probeClient.ts';
import { DestinationError } from '../lib/publicUrl.ts';

const service = probeConfig();
const target = 'https://example.org/';
let step = 'configuration: set an HTTPS PROBE_SERVICE_URL and a dedicated PROBE_SERVICE_KEY';
try {
  if (service.mode !== 'service') throw Error();
  const request = (path, init = {}) =>
    fetch(service.origin + path, {
      ...init,
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
  step = 'worker health: expected GET /healthz to return 204';
  if ((await request('/healthz')).status !== 204) throw Error();
  console.log('Worker health passed.');
  step = 'authentication: expected missing credentials to be denied';
  if ((await request('/measure', { method: 'POST', body: 'invalid' })).status !== 403) throw Error();
  step = 'destination filtering: expected the authenticated worker to reject an invalid target';
  const denied = await request('/measure', {
    method: 'POST',
    body: 'localhost',
    headers: { authorization: 'Bearer ' + service.key },
  });
  if (denied.status !== 400) throw Error();
  console.log('Authentication and target rejection passed.');
  step = 'outbound HTTPS: check DNS, TLS, response time and egress policy for example.org';
  const result = await measure(target, AbortSignal.timeout(8000));
  if (result.res.status !== 200 || result.bytes <= 0 || result.bytes > 524288) throw Error();
  console.log('Authenticated HTTPS measurement passed. No app settings were changed.');
} catch (error) {
  console.error('Probe check failed at ' + step + '.');
  if (error instanceof DestinationError) console.error('The test destination was rejected.');
  process.exitCode = 1;
}
