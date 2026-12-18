# MTD Lab HMRC remediation evidence — 18 December 2026

**Status: partial remediation; not release-ready or HMRC-recognised.** Base main commit `aa2710dc7312cd636d6c4389ec4f6c1fcf7207da`. Source reconstructed read-only from GitHub; the binary logo was excluded from local testing and is unchanged by this patch. No HMRC traffic, production deployment, merge or database write was performed. This is a developer evidence report, not an HMRC compatibility result.

## Confirmed findings and corrections

| Priority | Finding and evidence | Correction | Evidence status |
|---|---|---|---|
| P0 | `lib/year-end-finalisation.ts` could accept one business's fulfilled obligations when three businesses exist; it ignored unknown statuses and grouped calendar periods by start date. | Evaluate the specific business IDs, block unknown/unassigned obligations, require four distinct standard/calendar end dates for full-year sources, use end-date tax years, exclude sources clearly outside the year. Apply on both calculations routes and both screens. Query errors block server-side finalisation. | Local regression tests pass. Lifecycle-limited and grace-period cases need HMRC-derived scenarios; the conservative gate can block unusual legitimate cases until reconciled. |
| P0 | `app/api/hmrc/quarterly/submit/route.ts` reconciliation did not scope by business or exact start date; `lib/quarterly-submission-eligibility.ts` allowed unassigned obligations. | Exact taxpayer/firm/business/start/end match, forward fraud headers on follow-up GETs, allow calendar start in 2025/26 and derive year from period end. | Local regression covers unassigned obligations and calendar year; integration test of reconciliation and sync still required. |
| P0 | Final declaration accepted any posted calculation ID after readiness and consent. | Require accepted intent-to-finalise trigger and subsequent retrieval for same firm, taxpayer, year, ID and agent/direct capacity. UI cannot use an unrelated stored result; require main-agent relationship evidence when triggering intent to finalise. | Source change; route-level mocked test still required. Existing retrievals without matching trigger records will be blocked deliberately. |
| P0 | `lib/agent-authorisation.ts` permitted an authorised row even when the joined agent did not exist. | Require active joined agent; preserve revoked/expiry checks. | Source change; integration tests for main/supporting/revoked/expired and missing agent outstanding. |
| P0 | `lib/hmrc-fraud.ts` and three browser collectors supplied destination port as public source port and fabricated MFA, and sent client taxpayer ID as operator identity. | Remove client fabrication; ignore submitted port/MFA in production and use authenticated workspace username as user ID. Production fails closed until actual trusted data is available. Sandbox synthetic fallback retained for existing tests, NOT evidence of compliance. | Local tests pass for rejecting spoofed data; production proxy chain, client public source port and genuine MFA implementation still blockers. |
| P1 | UK property v6 request builder did not independently validate amount fields at the final send boundary. | Validate nonnegative and permitted signed fields, range, precision and finiteness before the audit/send. Retain detailed expenses without consolidated expenses. | Local regression passes. HMRC model and validator explicitly include taxDeducted and rentARoom.amountClaimed; field availability is not proof of annual-claim timing. Full annual/jointlyLet treatment and quarterly/annual workflow must be verified before changing fields. |

## Official source checks

- Edition 9: https://www.gov.uk/government/publications/edition-9-making-tax-digital-for-income-tax-software-developer-newsletter/edition-9-making-tax-digital-for-income-tax-software-developer-newsletter
- Property Business API 6.0: https://developer.service.hmrc.gov.uk/api-documentation/docs/api/service/property-business-api/6.0
- HMRC Property V6 source pinned to tree `dedc1b7ab9fd02991b9cb56ce2a60c36dda3e3ad`: https://github.com/hmrc/property-business-api/tree/dedc1b7ab9fd02991b9cb56ce2a60c36dda3e3ad/app/v6/createAmendUkPropertyCumulativeSummary ; Income, Expenses, RentARoomIncome, RentARoomExpenses and RulesValidator confirm accepted names and numeric ranges. Annual adjustments model has jointlyLet boolean. Published API fields do not prove that a particular claim belongs in a quarterly reporting journey.
- Year-end process: https://developer.service.hmrc.gov.uk/guides/income-tax-mtd-end-to-end-service-guide/documentation/make-updates-at-tax-year-end.html
- Individual Calculations 9.0 is listed for sandbox and production: https://developer.service.hmrc.gov.uk/api-documentation/docs/api/service/individual-calculations-api/9.0 (no downgrade proposed). Obtain exact endpoint and response fixtures before marking V9 compatible.
- Fraud data: https://developer.service.hmrc.gov.uk/guides/fraud-prevention/connection-method/web-app-via-server/ ; https://developer.service.hmrc.gov.uk/guides/fraud-prevention/getting-it-right/

## Open blockers (not corrected or verified)

1. P0: Production fraud source-port collection and actual MFA, all intermediary network details and validation against HMRC fraud header feedback. Do not enable production switches. Vercel architecture may require trusted ingress changes. Do not substitute an HTTP destination port.
2. P0: Capital Gains (including reliefs/losses), directorship details for all relevant employments and dividend coverage. No dedicated capital gains submission routes or directorship fields found in the inspected app; build complete, tax-year-versioned journeys against official schemas and test all applicable cases. Do not count existing tax-liability adjustments as capital gains coverage. Confirm the product recognition scope with HMRC.
3. P0: Calculations V9 actual trigger/retrieve/declaration success and error responses, amendment lifecycle, matching result and acting capacity. No live evidence gathered. Test finalisation for multiple self-employment/UK/foreign property sources, calendar elections, short/ceased businesses, annual-only businesses, and repeated syncs.
4. P1: UK Property V6 annual and quarterly amount timing, joint Rent a Room and tax already deducted; confirm with HMRC journey/tests, do not infer from a schema alone. Also test foreign property identifiers and country mapping.
5. P1: Agent Authorisation V2, Agent Client Relationships V1 and delegated/direct access, including stale relationship evidence and expiry; test main/supporting restrictions and revoked access.
6. P1: Other Income V3 feature gate in `lib/hmrc-api-versions.ts`; verify production entitlement independently of mere API documentation. Version-listed does not imply app access. Audit actual subscriptions for all required APIs, including Reliefs V3 and Losses V7.
7. P1: Edition 9 calendar election timing, refresh full obligations, negative scenarios, formal recognition and approved production credentials. Official API pages warn the new 2026/27 quarterly update product production-credential market window has closed; urgently confirm whether MTD Lab's existing application is in the eligible pipeline. Do not infer approval from this report.

## Test evidence

- Baseline: `npm test`, Node v24.24.0, 75 pass, one suite unable to start due to missing TypeScript dependency.
- Patch: `npm test`, 81 pass, one suite (`tests/hmrc-compatibility.test.ts`) fails to load with MODULE_NOT_FOUND: typescript. Test totals are runner entries, not all tests in the blocked suite. Dependency installation unavailable in this restricted workspace. Full build, TypeScript checking and CI remain unverified.
- `git diff --check`: clean.
- Added/expanded tests: `tests/year-end-finalisation.test.ts`, `tests/quarterly-submission-eligibility.test.ts`, `tests/hmrc-quarterly.test.ts`, `tests/hmrc-fraud.test.ts`. Existing static source tests updated for new operator identity.
- Supabase security advisor accessible: INFO item for RLS with no policy on quarterly drafts; app uses server-side firm-scoped access; no claim of complete database validation. No migration applied.
- Vercel project listing returned 403; deployment/build/environment evidence not independently verified. Do not assume active deployment represents this branch.

## Required before merge

Install locked dependencies in a permitted environment, run npm test, type check and build; validate new route behavior using mocks, then request separate approval for sandbox API submissions. Gather redacted timestamp, scenario, HTTP status, correlation ID, payload/response and exact commit per test; use a dedicated isolated sandbox environment. Never publish taxpayer identifiers or secrets. Obtain HMRC confirmation of recognition/credential status, complete all applicable P0/P1 scenarios, then request approval before merging or deploying.
