# Universal web diagnostics collector

- Cloudflare Worker: `tm-web-diagnostics` (`https://tm-web-diagnostics.christorng.workers.dev`)
- Private KV binding: `REPORTS`, namespace title `tm-web-diagnostics-private`
- Source: `cloudflare/web-diagnostics-worker.js`
- Tampermonkey script: `src/WebDiagnostics.user.js`
- No public report read/list endpoint. Reports are accessible only via the authorized Cloudflare management API.
- Reports expire after one day; pending pairing requests after one hour.
- Explicit full reports default to public text and viewport reconstruction. Both can be disabled. Inputs, scripts, hydration data and secrets are excluded. `userscriptInventory.running` lists observed current-document registrations, with standalone and bundled-module provenance; captured child frames may contain their own inventory. Optional JSON import stores metadata and import date only. Entries are diagnostic evidence, not a privileged installed-script enumeration.
- DOM capture is capped at four million characters, total upload at five MiB. Reports indicate truncation.

## One-time pairing

1. On the user's device, tap **回報 → 建立配對碼**; the UI displays a ten-character pairing code.
2. Through the Cloudflare API, look up `pending:<CODE>` in this Worker KV namespace. Value: `{deviceId,digest,requestedAt}`.
3. Approve by putting the SHA-256 digest (not the original secret) at KV key `device:<deviceId>`.
4. The user taps **確認已配對**. All future reports upload with a single explicit submission.
5. To revoke a device, delete the `device:<deviceId>` entry. To remove a report, delete `report:<reportId>`.

## Reading a report

List KV keys with prefix `report:` via Cloudflare API. Each key's metadata includes page, receivedAt, deviceId and mode. Read `report:<reportId>` via the Cloudflare management API. **There is no public read endpoint.**

Do not quote private page content in public GitHub PRs. Compare translation opt-outs, root `lang`, browser language, rendered article structure and subsequent Console/errors. Console capture begins only after explicit activation or requested capture on next reload; prior DevTools history cannot be retrieved.

## Success confirmations

In the existing web panel, **回報成功** sends a separate `outcome: verified` event. No capture runs: the collector stores just the sanitized page, time, version and optional correlation hints. A numeric public Hacker News item ID is accepted only for its exact public item route; other query strings and fragments are never sent. The browser keeps up to 24 sanitized page keys and recent issue receipts locally for 30 days to suggest a matching report ID. The event expires in one day like ordinary reports.

For cross-chat triage, list only private KV metadata first and check `outcome: verified`. Match the issue receipt or a unique exact page or public thread against the user's prior chats or Activity. Do not close multiple possible matches, treat a browser receipt as authentication proof outside this flow, or infer success from silence. Record a resolved match in shared private task context, without sending a duplicate chat reply. The collector does not have permission to edit ChatGPT conversations.

## Deferred issue reports

**暫時放棄** uses the same full sanitized capture and user-selected options as **立即送出**, tagging the report with `outcome: deferred`. It means unresolved, not a successful verification or a request to roll back. Review the latest report for the matching issue privately. Leave the current version in place if there is no demonstrated regression or reproducible fix. Notify only if evidence supports a useful rollback recommendation or a fix that has already passed an independent regression check; never request another speculative user retest. Existing reports expire after one day.

## API

- `GET /health`: public non-sensitive status.
- `POST /api/pair`: `{deviceId,secret}` creates a one-hour pairing code.
- `POST /api/status`: `{deviceId,secret}` checks authorization.
- `POST /api/report`: `{deviceId,secret,report}` stores a one-day report and returns an ID.
- `POST /api/success`: `{deviceId,secret,page,publicThreadId,relatedReportId,scriptVersion}` stores a one-day metadata-only success confirmation.
- `POST /api/delete`: `{deviceId,secret,reportId}` removes an owned report.

The secret is 256-bit device-generated random data kept in Tampermonkey storage; KV holds only the SHA-256 digest. All requests use HTTPS. CORS is not authentication. The public pairing endpoint has a basic IP-based rate limiter; add a Cloudflare WAF rule if abused.
`userscriptInventory.recent` contains locally observed versions from the last 30 days (up to 200 records), with UTC day granularity only. It contains no browsing URLs or page content, and may include older versions or scripts since disabled. It is sent only with an explicit full report.
