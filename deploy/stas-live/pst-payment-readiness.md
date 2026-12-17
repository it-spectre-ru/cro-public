# PST.NET launch checklist for Convertly

## Reasoning

Convertly already generates and stores the public and Pro sections of an audit. The portal can download the stored HTML export immediately while the merchant is offline. Providing free exports must leave the audit's payment state intact, so previously unpaid reports remain unpaid when checkout is enabled. In paid mode, the server must withhold both the Pro payload and the download link until it confirms the PST.NET order associated with that audit. A checkout return, a client request to check status, and a pending transfer are signals to check the order.

The current [OVH deployment](https://vps-66990e80.vps.ovh.net/stas/) responds with HTTP 200. Its existing domain-verification file responds with HTTP 200 at the app's `/stas/` prefix and HTTP 404 at the root of the host. The production integration therefore depends on the verification URL assigned to the **new** domain in the merchant dashboard. PST.NET publicly describes merchant checkout and webhooks. Confirm the specific merchant API contract in the dashboard before enabling checkout. [PST.NET Merchant](https://pst.net/merchant)

## Checklist and actions

1. **Keep the current free download available.**
   - **Reasoning.** The app can serve the complete HTML report from the saved audit while the domain migration is pending. Fetching it should require one click and no checkout.
   - **Actions.** Deploy with server-side `PST_PAYMENTS_ENABLED=false`. An unset flag also selects free mode. Confirm that both **Забрать план** controls call [DOWNLOAD_REPORT_FUNCTION] through the native download link and return the full HTML file with an attachment header. Confirm the price display says **Бесплатно** and that no PST.NET order is created.

2. **Verify the final domain and callback path.**
   - **Reasoning.** Merchant ownership and webhook reachability depend on the exact hostname and path. The current Netlify webhook setting points to a different deployment.
   - **Actions.** Route the new hostname to OVH, issue a valid TLS certificate, and test the final HTTPS host from outside the server. In PST.NET, add the final domain and serve the dashboard-issued verification token at exactly the requested URL. Check its status, plaintext response body, and lack of an intervening redirect. Register `https://<new-domain>/<app-base-if-any>/api/v1/payments/webhook`. Check the reverse proxy forwards POST and payloads at that path. If the app moves to the domain root, rebuild with the root base path and verify assets, routes and the webhook together.

3. **Configure the merchant and verify its API contract.**
   - **Reasoning.** The current adapter creates a merchant order and reads transfer variants and order status. The public merchant page does not specify the full request, webhook, and status schemas for this merchant account.
   - **Actions.** Confirm merchant activation, the API base and paths, credentials, payout mode, `$19.00` settlement currency, supported networks, invoice lifetime, minimums, and fees in the dashboard. Verify the adapter's expected order UUID, merchant UUID, audit reference, target amount/currency, final status, and HMAC signature shape against real test payloads. Confirm that `completed` represents an accepted full payment for the selected mode and that partial or unconfirmed transfers stay pending. Configure `PST_SECRET_KEY`, `PST_MERCHANT_UUID`, `PST_API_BASE_URL` and applicable `PST_STORE_MODE` / `PST_TARGET_*` on the OVH service. Set `PST_KEY_ID` and optional `PST_WEBHOOK_SECRET` according to the merchant's signing configuration. Keep secrets server-side and out of build output, version control and logs. [PST.NET Merchant](https://pst.net/merchant)

4. **Persist audits, orders and payment events.**
   - **Reasoning.** The local in-memory database loses all payment state on restart. The webhook and status endpoint need access to the same committed data, including the originally created PST order.
   - **Actions.** Configure a durable Postgres `DATABASE_URL` for the runtime, run `npm run db:migrate` against that database, and verify `audits`, `pst_orders` and `payment_events` on staging. Confirm backups and a restore procedure. If importing previously paid audits, reconcile those records with PST.NET before cutover. Exercise checkout retries after a timeout and repeated clicks. Confirm PST.NET's order-creation idempotency behavior or complete retry/reconciliation handling before accepting real payments.

5. **Authorize report delivery on the server.**
   - **Reasoning.** Changing a URL, a button, or browser state never proves a payment. Each newly generated audit has its own ID even when its analysis is cached. Existing anonymous report URLs function as bearer links for their audit.
   - **Actions.** In paid mode, [PAYMENT_CHECK] must accept a valid PST.NET notification or a server-side provider status check for the locally recorded merchant order and audit with the expected amount and currency. Verify replay handling and atomic recording of entitlement plus the event. Return [REPORT_LINK] only for entitled audits, then repeat the access check on the attachment request and send `Cache-Control: private, no-store`. Apply request size limits at the reverse proxy and rate limits for checkout and polling. Keep report URLs out of third-party analytics and referrer logs where possible. If buyer-bound access is required, add session ownership before activation.

6. **Check the purchase experience.**
   - **Reasoning.** Crypto payment confirmation can take time, and the same user may return to a pending or expired invoice.
   - **Actions.** Verify the Russian and English UI on mobile and desktop. Show the price and the exact token, network, amount and deposit address before transfer. Validate loading, awaiting confirmation, cancellation, expiry, retry and gateway-error messages. Confirm the paid view replaces the purchase button with the download action and remains available after reload. Publish merchant support and refund instructions suited to the chosen payment flow.

7. **Test both modes before rollout.**
   - **Reasoning.** A passing mocked flow verifies app logic. A real merchant test is needed to verify the migrated domain, reverse proxy, gateway contract and settlement.
   - **Actions.** On staging, check immediate free export, then switch to paid mode and verify an unpaid status response has no link or Pro data and a direct download returns HTTP 403. Test pending, expired, failed, wrong amount/currency, wrong merchant/order, duplicate callback and delayed webhook cases. Complete a merchant-approved test transaction, download the file, restart the service, and verify the same paid report still opens. Observe invoice failures, signature failures and webhook delays without logging private payloads or credentials.

## Key activation steps

- Ship the app in free mode during migration.
- Verify the final domain, merchant API, webhook and persistent database. Complete the staging transaction and obtain approval to accept real payments.
- Set `PST_PAYMENTS_ENABLED=true` on the OVH runtime and restart the service. Run the paid smoke checks on the final host.
- To pause new orders while retaining the paid gate, return HTTP 503 for checkout creation at the reverse proxy and keep the status, webhook and download routes available. Use `PST_PAYMENTS_ENABLED=false` only when intentionally reopening free downloads.
