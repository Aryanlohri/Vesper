import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
// Fail without logging matched values. Test fixture tokens must be constructed, never real.
const paths = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0');
const sensitive =
  /(?:-----BEGIN (?:RSA |OPENSSH |EC |DSA |PGP )?PRIVATE KEY-----|\bgh[opusr]_[a-zA-Z0-9]{36,}|\bgithub_pat_[A-Za-z0-9_]{50,}|\bAKIA[A-Z0-9]{16}\b|\bAIza[0-9A-Za-z_-]{35}\b|\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}\b|\bxox[baprs]-[0-9A-Za-z-]{12,}\b|rediss?:\/\/[^:\s/]+:[^\s@]{12,}@|^(?:GITHUB_TOKEN|GITHUB_CLIENT_SECRET|AUTH_SECRET|PROBE_SERVICE_KEY|UPSTASH_REDIS_REST_TOKEN|KV_REST_API_TOKEN|TURNSTILE_SECRET_KEY)=[^\s]{12,})/m;
for (const path of paths.filter((x) => x && !x.endsWith('.png') && x !== '.env.example')) {
  if (sensitive.test(readFileSync(path, 'utf8'))) {
    console.error('Potential secret in', path);
    process.exitCode = 1;
  }
}
