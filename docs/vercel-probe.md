# Launch Vesper on Vercel with isolated website probes

The Next.js app can launch on its own. Speed Duel and other website measurements need a separate running worker. The browser talks to Vesper, Vesper calls the worker over HTTPS, and only the worker connects to the submitted site.

## 1. Launch the app with probes paused

Use the repository root, the Next.js preset and Node.js 24.x. Keep any existing app credentials and domain settings. See [operations](operations.md) for sign-in and shared quotas. Set `NEXT_PUBLIC_SITE_URL` to the canonical HTTPS origin before the production build.

In Vercel [environment variables](https://vercel.com/docs/environment-variables), set these values for both Preview and Production and create a new deployment.

| Variable | First deployment | After worker verification |
| --- | --- | --- |
| `REQUIRE_PROBE_SERVICE` | `1` | `1` |
| `DISABLE_PROBE` | `1` | `0` |
| `PROBE_SERVICE_URL` | Leave unset | Worker HTTPS origin, e.g. `https://probe.example.com` |
| `PROBE_SERVICE_KEY` | Leave unset | Dedicated secret shared with that environment's worker |

Verify the homepage and dashboard load. `/api/status` should report website probes as `Suspended`. Save this deployment as a rollback target. The explicit service requirement also prevents local execution if Vercel system variables are hidden.

## 2. Prepare the separate worker

Choose a container host that can enforce outbound network rules and terminate TLS. Keep probes paused if the host cannot enforce these restrictions. The worker needs no Vercel token, GitHub token, Redis access or cloud service account.

1. Build from the same revision as the app, with the repository root as the build context. Run `docker build -f service/Dockerfile -t vesper-probe .`. Use the image's default non-root user and start command. The listener uses `PORT` or 8787. Allow one CPU and 192 MiB of memory, drop capabilities and use a read-only filesystem.
2. Generate a fresh 32-byte random value encoded as 64 hex characters in a password manager for each environment. Supply it as the runtime secret `PROBE_SERVICE_KEY`. Keep it out of build arguments, browser code, source control, logs and chat. Use a separate worker and key for trusted previews. Leave probes off for untrusted previews.
3. Default-deny egress. Permit DNS to an approved resolver and TCP 80/443 to public web addresses only. Block internal networks, node and cluster ranges, metadata, loopback, link-local and special-use addresses. Cover both IP families or disable IPv6 egress. Verify with the host's network policy tests and flow logs. Application-level URL rejection alone cannot establish network isolation. See [OWASP SSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html).
4. Keep the raw container port private. Route only `GET /healthz` and `POST /measure` through a rate-limited HTTPS gateway reachable by Vercel. Preserve the Authorization header, reject redirects, cap request bodies at 2 KiB and disable caching. Redact headers, query strings and bodies from logs. Set the health check to `GET /healthz` (204 with no body). A healthy process does not prove outbound connectivity.
5. If using Kubernetes, adapt [the sample policy](../service/network-policy.yaml) to the cluster's DNS, node ranges and ingress controller. Its default ingress selector expects a same-namespace Vesper pod. Vercel needs a reachable gateway. Verify the cluster [enforces the policy](https://kubernetes.io/docs/concepts/services-networking/network-policies/) and check for other policies that grant broader access.

## 3. Test before enabling production

From a trusted Node 24 checkout with dependencies installed, inject the worker origin and key as environment variables through your secret manager. Run `npm run probe:check`. The command reads the process environment directly. It checks health, missing credentials (403), invalid destination rejection (400), and a successful HTTPS measurement of example.org. The key goes only to the worker. Repeat for each environment.

Enable the table's final settings in a trusted Preview first and redeploy. Verify shared rate limits and the edge quota for `/api/probe`. Use a separate Upstash database per environment and set `REQUIRE_REDIS=1` after verifying the connection. This flag affects other metered routes too.

- Check the homepage, dashboard and an existing GitHub view. `/api/status` reports configuration, not live worker reachability.
- Verify `/api/probe?url=https%3A%2F%2Fexample.org%2F` returns 200 with a nonzero byte count. Verify `/api/probe?url=localhost` returns 400.
- In staging only, stop the worker. The measurement should fail with 502 or 504. Confirm the homepage remains usable, then restore the worker and repeat the successful check.

Apply the final Production settings with the production worker's own key and redeploy. Repeat the read-only checks. Monitor errors, latency, quota rejections and costs.

## Pause or roll back

Set `DISABLE_PROBE=1` and redeploy, or use [Vercel rollback](https://vercel.com/docs/instant-rollback) to restore the saved paused deployment. Confirm website probes are suspended and the homepage works. For an exposed key, immediately block traffic at the gateway and revoke the worker key. Replace it on both ends, verify the worker and redeploy before reopening access.

## Local rehearsal

With Node 24 and dependencies installed, run `npm run build` followed by `node tests/probe-integration.mjs`. Reserve loopback ports 3451, 3452 and 8787. Add `--online` to make two live measurements of example.org. The rehearsal uses a temporary key and loopback HTTP. It cannot verify production TLS, gateway rules or network isolation.
